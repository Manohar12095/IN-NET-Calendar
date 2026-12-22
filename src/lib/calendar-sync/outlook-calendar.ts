import type {
  NormalizedExternalEvent,
  OAuthTokens,
} from "@/lib/calendar-sync/google-calendar";

export function getOutlookCalendarOAuthConfig(siteUrl: string) {
  const clientId = process.env.MICROSOFT_CLIENT_ID?.trim();
  const clientSecret = process.env.MICROSOFT_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    redirectUri: `${siteUrl.replace(/\/$/, "")}/api/calendar-sync/oauth/outlook/callback`,
    scopes: [
      "offline_access",
      "openid",
      "profile",
      "email",
      "User.Read",
      "Calendars.ReadWrite",
    ].join(" "),
  };
}

export async function refreshOutlookCalendarToken(params: {
  refreshToken: string;
  clientId: string;
  clientSecret: string;
  redirectUri: string;
}): Promise<OAuthTokens> {
  const res = await fetch(
    "https://login.microsoftonline.com/common/oauth2/v2.0/token",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: params.clientId,
        client_secret: params.clientSecret,
        refresh_token: params.refreshToken,
        redirect_uri: params.redirectUri,
        grant_type: "refresh_token",
      }),
    }
  );
  if (!res.ok) {
    throw new Error(`Outlook token refresh failed (${res.status})`);
  }
  const json = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in?: number;
  };
  return {
    accessToken: json.access_token,
    refreshToken: json.refresh_token ?? params.refreshToken,
    expiresAt: Date.now() + (json.expires_in ?? 3500) * 1000,
  };
}

export async function listOutlookCalendars(accessToken: string): Promise<
  Array<{ id: string; name: string; isDefaultCalendar?: boolean; canEdit?: boolean }>
> {
  const res = await fetch("https://graph.microsoft.com/v1.0/me/calendars", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`Failed listing Outlook calendars (${res.status})`);
  const json = (await res.json()) as {
    value?: Array<{
      id: string;
      name: string;
      isDefaultCalendar?: boolean;
      canEdit?: boolean;
    }>;
  };
  return json.value ?? [];
}

export async function incrementalPullOutlookEvents(params: {
  accessToken: string;
  calendarId: string;
  deltaLink?: string | null;
}): Promise<{
  events: NormalizedExternalEvent[];
  nextDeltaLink: string | null;
}> {
  const startDt = new Date(Date.now() - 30 * 86_400_000).toISOString();
  const endDt = new Date(Date.now() + 180 * 86_400_000).toISOString();

  let url =
    params.deltaLink ||
    `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(
      params.calendarId
    )}/calendarView/delta?startDateTime=${encodeURIComponent(
      startDt
    )}&endDateTime=${encodeURIComponent(endDt)}`;

  const collected: NormalizedExternalEvent[] = [];
  let nextDeltaLink: string | null = null;
  let pages = 0;

  while (url && pages < 5) {
    pages += 1;
    const res = await fetch(url, {
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        Prefer: 'odata.maxpagesize=100, outlook.timezone="UTC"',
      },
    });
    if (res.status === 410 && params.deltaLink) {
      return incrementalPullOutlookEvents({
        accessToken: params.accessToken,
        calendarId: params.calendarId,
        deltaLink: null,
      });
    }
    if (!res.ok) {
      throw new Error(`Microsoft Graph calendar pull failed (${res.status})`);
    }
    const json = (await res.json()) as {
      value?: Array<{
        id: string;
        subject?: string;
        bodyPreview?: string;
        isAllDay?: boolean;
        onlineMeeting?: { joinUrl?: string };
        location?: { displayName?: string };
        organizer?: { emailAddress?: { address?: string } };
        start?: { dateTime?: string; timeZone?: string };
        end?: { dateTime?: string; timeZone?: string };
        transactionId?: string;
        "@removed"?: { reason?: string };
      }>;
      "@odata.nextLink"?: string;
      "@odata.deltaLink"?: string;
    };

    for (const item of json.value ?? []) {
      const removed = Boolean(item["@removed"]);
      const startIso = item.start?.dateTime
        ? new Date(
            item.start.dateTime.endsWith("Z")
              ? item.start.dateTime
              : `${item.start.dateTime}Z`
          ).toISOString()
        : new Date().toISOString();
      const endIso = item.end?.dateTime
        ? new Date(
            item.end.dateTime.endsWith("Z")
              ? item.end.dateTime
              : `${item.end.dateTime}Z`
          ).toISOString()
        : null;

      collected.push({
        externalId: item.id,
        cancelled: removed,
        title: item.subject || "(Untitled Outlook Event)",
        description: item.bodyPreview ?? null,
        startIso,
        endIso,
        allDay: Boolean(item.isAllDay),
        location: item.location?.displayName ?? null,
        meetingLink: item.onlineMeeting?.joinUrl ?? null,
        timezone: item.start?.timeZone || "UTC",
        organizerEmail: item.organizer?.emailAddress?.address ?? null,
        isInnetOrigin: Boolean(item.transactionId?.startsWith("innet-")),
      });
    }

    if (json["@odata.deltaLink"]) {
      nextDeltaLink = json["@odata.deltaLink"];
      break;
    }
    url = json["@odata.nextLink"] ?? "";
  }

  return { events: collected, nextDeltaLink };
}

export async function pushEventToOutlook(params: {
  accessToken: string;
  calendarId: string;
  externalEventId?: string | null;
  event: {
    id: string;
    title: string;
    description?: string | null;
    start_at: string;
    end_at?: string | null;
    all_day: boolean;
    location?: string | null;
  };
}): Promise<{ externalEventId: string }> {
  const body = {
    subject: params.event.title,
    body: params.event.description
      ? { contentType: "Text", content: params.event.description }
      : undefined,
    isAllDay: params.event.all_day,
    location: params.event.location ? { displayName: params.event.location } : undefined,
    start: { dateTime: params.event.start_at.replace(/Z$/, ""), timeZone: "UTC" },
    end: {
      dateTime: (
        params.event.end_at ||
        new Date(new Date(params.event.start_at).getTime() + 3_600_000).toISOString()
      ).replace(/Z$/, ""),
      timeZone: "UTC",
    },
    transactionId: `innet-${params.event.id}`,
  };

  const url = params.externalEventId
    ? `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(
        params.calendarId
      )}/events/${encodeURIComponent(params.externalEventId)}`
    : `https://graph.microsoft.com/v1.0/me/calendars/${encodeURIComponent(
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
    throw new Error(`Push to Outlook Calendar failed (${res.status})`);
  }
  const saved = (await res.json()) as { id: string };
  return { externalEventId: saved.id };
}

export async function queryOutlookSchedule(params: {
  accessToken: string;
  emails: string[];
  startTimeIso: string;
  endTimeIso: string;
}): Promise<Array<{ scheduleId: string; items: Array<{ start: string; end: string; status: string }> }>> {
  const res = await fetch(
    "https://graph.microsoft.com/v1.0/me/calendar/getSchedule",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${params.accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        schedules: params.emails,
        startTime: { dateTime: params.startTimeIso, timeZone: "UTC" },
        endTime: { dateTime: params.endTimeIso, timeZone: "UTC" },
        availabilityViewInterval: 30,
      }),
    }
  );
  if (!res.ok) return [];
  const json = (await res.json()) as {
    value?: Array<{
      scheduleId: string;
      scheduleItems?: Array<{
        status?: string;
        start?: { dateTime?: string };
        end?: { dateTime?: string };
      }>;
    }>;
  };
  return (json.value ?? []).map((v) => ({
    scheduleId: v.scheduleId,
    items: (v.scheduleItems ?? []).map((it) => ({
      start: it.start?.dateTime ?? "",
      end: it.end?.dateTime ?? "",
      status: it.status ?? "busy",
    })),
  }));
}
