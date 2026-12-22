import crypto from "node:crypto";

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string | null;
  expiresAt?: number; // epoch ms
}

export interface NormalizedExternalEvent {
  externalId: string;
  cancelled?: boolean;
  etag?: string | null;
  title: string;
  description?: string | null;
  startIso: string;
  endIso?: string | null;
  allDay: boolean;
  location?: string | null;
  meetingLink?: string | null;
  rrule?: string | null;
  timezone: string;
  organizerEmail?: string | null;
  isInnetOrigin?: boolean;
}

export function getGoogleCalendarOAuthConfig(siteUrl: string) {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: `${siteUrl.replace(/\/$/, "")}/api/calendar-sync/oauth/google/callback`,
    scopes: [
      "openid",
      "email",
      "https://www.googleapis.com/auth/calendar.events",
      "https://www.googleapis.com/auth/calendar.readonly",
    ].join(" "),
  };
}

export async function refreshGoogleCalendarToken(params: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
}): Promise<OAuthTokens> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: params.clientId,
      client_secret: params.clientSecret,
      refresh_token: params.refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (!res.ok) {
    throw new Error(`Google token refresh failed (${res.status})`);
  }
  const json = (await res.json()) as {
    access_token: string;
    expires_in?: number;
    refresh_token?: string;
  };
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? params.refreshToken,
    expiresAt: Date.now() + (json.expires_in ?? 3500) * 1000,
  };
}

export async function listGoogleCalendars(accessToken: string): Promise<
  Array<{ id: string; summary: string; primary?: boolean; accessRole?: string }>
> {
  const res = await fetch(
    "https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader",
    { headers: { Authorization: `Bearer ${accessToken}` } }
  );
  if (!res.ok) throw new Error(`Failed listing Google calendars (${res.status})`);
  const json = (await res.json()) as {
    items?: Array<{
      id: string;
      summary: string;
      primary?: boolean;
      accessRole?: string;
    }>;
  };
  return json.items ?? [];
}

export async function incrementalPullGoogleEvents(params: {
  accessToken: string;
  calendarId: string;
  syncToken?: string | null;
}): Promise<{
  events: NormalizedExternalEvent[];
  nextSyncToken: string | null;
  resetRequired: boolean;
}> {
  const baseUrl = new URL(
    `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
      params.calendarId
    )}/events`
  );
  baseUrl.searchParams.set("maxResults", "250");
  baseUrl.searchParams.set("singleEvents", "false");

  if (params.syncToken) {
    baseUrl.searchParams.set("syncToken", params.syncToken);
  } else {
    baseUrl.searchParams.set(
      "timeMin",
      new Date(Date.now() - 30 * 86_400_000).toISOString()
    );
  }

  const res = await fetch(baseUrl.toString(), {
    headers: { Authorization: `Bearer ${params.accessToken}` },
  });

  if (res.status === 410 && params.syncToken) {
    return incrementalPullGoogleEvents({
      accessToken: params.accessToken,
      calendarId: params.calendarId,
      syncToken: null,
    });
  }

  if (!res.ok) {
    throw new Error(`Google Calendar events pull failed (${res.status})`);
  }

  const json = (await res.json()) as {
    items?: Array<{
      id: string;
      status?: string;
      etag?: string;
      summary?: string;
      description?: string;
      location?: string;
      hangoutLink?: string;
      organizer?: { email?: string };
      recurrence?: string[];
      start?: { dateTime?: string; date?: string; timeZone?: string };
      end?: { dateTime?: string; date?: string; timeZone?: string };
      extendedProperties?: { private?: { innetOrigin?: string } };
    }>;
    nextSyncToken?: string;
  };

  const events: NormalizedExternalEvent[] = (json.items ?? []).map((item) => {
    const allDay = Boolean(item.start?.date && !item.start?.dateTime);
    const startIso = item.start?.dateTime
      ? new Date(item.start.dateTime).toISOString()
      : item.start?.date
        ? `${item.start.date}T00:00:00.000Z`
        : new Date().toISOString();
    const endIso = item.end?.dateTime
      ? new Date(item.end.dateTime).toISOString()
      : item.end?.date
        ? `${item.end.date}T23:59:59.000Z`
        : null;
    const rruleRaw = (item.recurrence ?? []).find((r) =>
      r.toUpperCase().startsWith("RRULE:")
    );

    return {
      externalId: item.id,
      cancelled: item.status === "cancelled",
      etag: item.etag ?? null,
      title: item.summary || "(Untitled Google Event)",
      description: item.description ?? null,
      startIso,
      endIso,
      allDay,
      location: item.location ?? null,
      meetingLink: item.hangoutLink ?? null,
      rrule: rruleRaw ? rruleRaw.replace(/^RRULE:/i, "") : null,
      timezone: item.start?.timeZone || "UTC",
      organizerEmail: item.organizer?.email ?? null,
      isInnetOrigin: item.extendedProperties?.private?.innetOrigin === "innet",
    };
  });

  return {
    events,
    nextSyncToken: json.nextSyncToken ?? null,
    resetRequired: false,
  };
}

export async function pushEventToGoogle(params: {
  accessToken: string;
  calendarId: string;
  externalEventId?: string | null;
  event: {
    title: string;
    description?: string | null;
    start_at: string;
    end_at?: string | null;
    all_day: boolean;
    location?: string | null;
    timezone: string;
    rrule?: string | null;
  };
}): Promise<{ externalEventId: string; etag: string | null }> {
  const body = {
    summary: params.event.title,
    description: params.event.description ?? undefined,
    location: params.event.location ?? undefined,
    start: params.event.all_day
      ? { date: params.event.start_at.slice(0, 10) }
      : { dateTime: params.event.start_at, timeZone: params.event.timezone || "UTC" },
    end: params.event.all_day
      ? {
          date: (params.event.end_at || params.event.start_at).slice(0, 10),
        }
      : {
          dateTime:
            params.event.end_at ||
            new Date(new Date(params.event.start_at).getTime() + 3_600_000).toISOString(),
          timeZone: params.event.timezone || "UTC",
        },
    ...(params.event.rrule ? { recurrence: [`RRULE:${params.event.rrule}`] } : {}),
    extendedProperties: { private: { innetOrigin: "innet" } },
  };

  const url = params.externalEventId
    ? `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        params.calendarId
      )}/events/${encodeURIComponent(params.externalEventId)}`
    : `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(
        params.calendarId
      )}/events`;

  const res = await fetch(url, {
    method: params.externalEventId ? "PATCH" : "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    throw new Error(`Push to Google Calendar failed (${res.status})`);
  }
  const saved = (await res.json()) as { id: string; etag?: string };
  return { externalEventId: saved.id, etag: saved.etag ?? null };
}

export async function queryGoogleFreeBusy(params: {
  accessToken: string;
  timeMin: string;
  timeMax: string;
  calendarIds: string[];
}): Promise<Array<{ start: string; end: string }>> {
  const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${params.accessToken}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      timeMin: params.timeMin,
      timeMax: params.timeMax,
      items: params.calendarIds.map((id) => ({ id })),
    }),
  });
  if (!res.ok) return [];
  const json = (await res.json()) as {
    calendars?: Record<string, { busy?: Array<{ start: string; end: string }> }>;
  };
  const out: Array<{ start: string; end: string }> = [];
  for (const cal of Object.values(json.calendars ?? {})) {
    for (const slot of cal.busy ?? []) out.push(slot);
  }
  return out;
}

export function hashSyncedPayload(input: unknown): string {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(input))
    .digest("hex")
    .slice(0, 32);
}
