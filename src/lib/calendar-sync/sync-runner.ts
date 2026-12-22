import { getPublicEnv } from "@/lib/env";
import { decryptJson, encryptJson } from "@/lib/integrations/crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  getGoogleCalendarOAuthConfig,
  hashSyncedPayload,
  incrementalPullGoogleEvents,
  pushEventToGoogle,
  refreshGoogleCalendarToken,
  type OAuthTokens,
} from "@/lib/calendar-sync/google-calendar";
import {
  getOutlookCalendarOAuthConfig,
  incrementalPullOutlookEvents,
  pushEventToOutlook,
  refreshOutlookCalendarToken,
} from "@/lib/calendar-sync/outlook-calendar";

async function ensureFreshAccessToken(connection: {
  id: string;
  provider: "google_calendar" | "outlook_calendar";
  secrets_enc: string;
}): Promise<string> {
  const admin = createSupabaseAdminClient();
  const tokens = decryptJson<OAuthTokens>(connection.secrets_enc);
  if (!tokens?.accessToken) {
    throw new Error("Encrypted OAuth credentials missing or invalid");
  }

  const needsRefresh =
    Boolean(tokens.expiresAt && tokens.expiresAt < Date.now() + 60_000) &&
    Boolean(tokens.refreshToken);

  if (!needsRefresh) return tokens.accessToken;

  const siteUrl = getPublicEnv().siteUrl;
  let nextTokens: OAuthTokens;
  if (connection.provider === "google_calendar") {
    const cfg = getGoogleCalendarOAuthConfig(siteUrl);
    if (!cfg) throw new Error("Google OAuth config missing");
    nextTokens = await refreshGoogleCalendarToken({
      refreshToken: tokens.refreshToken!,
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
    });
  } else {
    const cfg = getOutlookCalendarOAuthConfig(siteUrl);
    if (!cfg) throw new Error("Microsoft OAuth config missing");
    nextTokens = await refreshOutlookCalendarToken({
      refreshToken: tokens.refreshToken!,
      clientId: cfg.clientId,
      clientSecret: cfg.clientSecret,
      redirectUri: cfg.redirectUri,
    });
  }

  await admin
    .from("external_calendar_connections")
    .update({ secrets_enc: encryptJson(nextTokens), status: "connected" })
    .eq("id", connection.id);

  return nextTokens.accessToken;
}

export async function syncExternalCalendarConnection(connectionId: string): Promise<{
  pulled: number;
  pushed: number;
  conflicts: number;
}> {
  const admin = createSupabaseAdminClient();
  const { data: conn } = await admin
    .from("external_calendar_connections")
    .select("*")
    .eq("id", connectionId)
    .maybeSingle();

  if (!conn || conn.status === "disconnected" || conn.status === "revoked") {
    throw new Error("Connection is inactive");
  }

  const { data: job } = await admin
    .from("calendar_sync_jobs")
    .insert({
      user_id: conn.user_id,
      connection_id: conn.id,
      status: "running",
      started_at: new Date().toISOString(),
    })
    .select("*")
    .single();

  let pulled = 0;
  let pushed = 0;
  const conflicts = 0;

  try {
    const accessToken = await ensureFreshAccessToken(conn);
    const { data: mappings } = await admin
      .from("external_calendar_mappings")
      .select("*")
      .eq("connection_id", conn.id)
      .eq("sync_enabled", true);

    for (const mapping of mappings ?? []) {
      let localCalId = mapping.local_calendar_id;
      if (!localCalId) {
        const { data: createdCal } = await admin
          .from("user_calendars")
          .insert({
            user_id: conn.user_id,
            name: `${mapping.external_calendar_name} (${conn.provider === "google_calendar" ? "Google" : "Outlook"})`,
            calendar_kind: "external",
            color: conn.provider === "google_calendar" ? "#10b981" : "#0ea5e9",
            is_visible: true,
          })
          .select("id")
          .single();
        localCalId = createdCal?.id ?? null;
        if (localCalId) {
          await admin
            .from("external_calendar_mappings")
            .update({ local_calendar_id: localCalId })
            .eq("id", mapping.id);
        }
      }

      // 1. Pull remote deltas
      let remoteEvents: Awaited<
        ReturnType<typeof incrementalPullGoogleEvents>
      >["events"] = [];
      let nextSyncToken: string | null = mapping.sync_token;
      let nextDeltaLink: string | null = mapping.delta_link;

      if (conn.provider === "google_calendar") {
        const res = await incrementalPullGoogleEvents({
          accessToken,
          calendarId: mapping.external_calendar_id,
          syncToken: mapping.sync_token,
        });
        remoteEvents = res.events;
        if (res.nextSyncToken) nextSyncToken = res.nextSyncToken;
      } else {
        const res = await incrementalPullOutlookEvents({
          accessToken,
          calendarId: mapping.external_calendar_id,
          deltaLink: mapping.delta_link,
        });
        remoteEvents = res.events;
        if (res.nextDeltaLink) nextDeltaLink = res.nextDeltaLink;
      }

      for (const re of remoteEvents) {
        const { data: existingMap } = await admin
          .from("external_event_mappings")
          .select("*")
          .eq("mapping_id", mapping.id)
          .eq("external_event_id", re.externalId)
          .maybeSingle();

        if (re.cancelled) {
          if (existingMap) {
            await admin
              .from("events")
              .update({ deleted_at: new Date().toISOString() })
              .eq("id", existingMap.local_event_id)
              .eq("user_id", conn.user_id);
          }
          continue;
        }

        const remoteHash = hashSyncedPayload({
          t: re.title,
          s: re.startIso,
          e: re.endIso,
          l: re.location,
        });

        if (existingMap) {
          if (existingMap.last_synced_hash === remoteHash) continue; // No net change (loop guard)
          await admin
            .from("events")
            .update({
              title: re.title,
              description: re.description ?? null,
              start_at: re.startIso,
              end_at: re.endIso ?? null,
              all_day: re.allDay,
              location: re.location ?? null,
              meeting_link: re.meetingLink ?? null,
              rrule: re.rrule ?? null,
              timezone: re.timezone,
            })
            .eq("id", existingMap.local_event_id)
            .eq("user_id", conn.user_id);

          await admin
            .from("external_event_mappings")
            .update({
              etag: re.etag ?? null,
              last_synced_hash: remoteHash,
              last_synced_at: new Date().toISOString(),
            })
            .eq("id", existingMap.id);
          pulled += 1;
        } else {
          const { data: insertedEv } = await admin
            .from("events")
            .insert({
              user_id: conn.user_id,
              calendar_id: localCalId,
              title: re.title,
              description: re.description ?? null,
              start_at: re.startIso,
              end_at: re.endIso ?? null,
              all_day: re.allDay,
              location: re.location ?? null,
              meeting_link: re.meetingLink ?? null,
              rrule: re.rrule ?? null,
              timezone: re.timezone,
              organizer_email: re.organizerEmail ?? null,
              source_provider: conn.provider,
            })
            .select("id")
            .single();

          if (insertedEv) {
            await admin.from("external_event_mappings").insert({
              user_id: conn.user_id,
              connection_id: conn.id,
              mapping_id: mapping.id,
              local_event_id: insertedEv.id,
              external_event_id: re.externalId,
              owner_system: conn.provider,
              etag: re.etag ?? null,
              last_synced_hash: remoteHash,
            });
            pulled += 1;
          }
        }
      }

      // 2. Push local events (when two_way) without touching events owned by external provider unless modified locally
      if (mapping.sync_direction === "two_way" && localCalId) {
        const sinceIso =
          mapping.last_synced_at ??
          new Date(Date.now() - 24 * 3_600_000).toISOString();
        const { data: localModified } = await admin
          .from("events")
          .select("*")
          .eq("user_id", conn.user_id)
          .eq("calendar_id", localCalId)
          .eq("source_provider", "local")
          .is("deleted_at", null)
          .gte("updated_at", sinceIso)
          .limit(50);

        for (const le of localModified ?? []) {
          const { data: mapRow } = await admin
            .from("external_event_mappings")
            .select("*")
            .eq("local_event_id", le.id)
            .eq("mapping_id", mapping.id)
            .maybeSingle();

          const localHash = hashSyncedPayload({
            t: le.title,
            s: le.start_at,
            e: le.end_at,
            l: le.location,
          });
          if (mapRow && mapRow.last_synced_hash === localHash) continue;

          if (conn.provider === "google_calendar") {
            const pushedRes = await pushEventToGoogle({
              accessToken,
              calendarId: mapping.external_calendar_id,
              externalEventId: mapRow?.external_event_id ?? null,
              event: le,
            });
            if (mapRow) {
              await admin
                .from("external_event_mappings")
                .update({
                  etag: pushedRes.etag,
                  last_synced_hash: localHash,
                  last_synced_at: new Date().toISOString(),
                })
                .eq("id", mapRow.id);
            } else {
              await admin.from("external_event_mappings").insert({
                user_id: conn.user_id,
                connection_id: conn.id,
                mapping_id: mapping.id,
                local_event_id: le.id,
                external_event_id: pushedRes.externalEventId,
                owner_system: "local",
                etag: pushedRes.etag,
                last_synced_hash: localHash,
              });
            }
            pushed += 1;
          } else {
            const pushedRes = await pushEventToOutlook({
              accessToken,
              calendarId: mapping.external_calendar_id,
              externalEventId: mapRow?.external_event_id ?? null,
              event: le,
            });
            if (mapRow) {
              await admin
                .from("external_event_mappings")
                .update({
                  last_synced_hash: localHash,
                  last_synced_at: new Date().toISOString(),
                })
                .eq("id", mapRow.id);
            } else {
              await admin.from("external_event_mappings").insert({
                user_id: conn.user_id,
                connection_id: conn.id,
                mapping_id: mapping.id,
                local_event_id: le.id,
                external_event_id: pushedRes.externalEventId,
                owner_system: "local",
                last_synced_hash: localHash,
              });
            }
            pushed += 1;
          }
        }
      }

      await admin
        .from("external_calendar_mappings")
        .update({
          sync_token: nextSyncToken,
          delta_link: nextDeltaLink,
          last_synced_at: new Date().toISOString(),
          last_error: null,
        })
        .eq("id", mapping.id);
    }

    await admin
      .from("external_calendar_connections")
      .update({
        status: "connected",
        last_sync_at: new Date().toISOString(),
        last_success_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", conn.id);

    if (job) {
      await admin
        .from("calendar_sync_jobs")
        .update({
          status: "completed",
          pulled_count: pulled,
          pushed_count: pushed,
          conflicts_count: conflicts,
          finished_at: new Date().toISOString(),
        })
        .eq("id", job.id);
    }

    await admin.from("calendar_sync_logs").insert({
      user_id: conn.user_id,
      connection_id: conn.id,
      job_id: job?.id ?? null,
      level: "info",
      message: `Synchronized ${pulled} pulled, ${pushed} pushed`,
    });

    return { pulled, pushed, conflicts };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Sync failed";
    await admin
      .from("external_calendar_connections")
      .update({
        status: msg.includes("401") || msg.includes("403") ? "revoked" : "error",
        last_sync_at: new Date().toISOString(),
        last_error: msg,
      })
      .eq("id", conn.id);

    if (job) {
      await admin
        .from("calendar_sync_jobs")
        .update({
          status: "failed",
          error_message: msg,
          finished_at: new Date().toISOString(),
        })
        .eq("id", job.id);
    }

    await admin.from("calendar_sync_logs").insert({
      user_id: conn.user_id,
      connection_id: conn.id,
      job_id: job?.id ?? null,
      level: "error",
      message: msg,
    });

    throw err;
  }
}
