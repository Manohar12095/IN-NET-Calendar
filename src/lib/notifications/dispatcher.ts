import webpush from "web-push";
import { Resend } from "resend";
import { render } from "@react-email/render";
import { formatInTimeZone } from "date-fns-tz";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { ReminderEmail } from "@/emails/ReminderEmail";
import { sendReminderToConnections } from "@/lib/integrations/notify";
import { getSiteUrl } from "@/lib/integrations/catalog";
import { scheduleProjectEvent } from "@/lib/integrations/outbound";

export function isWithinQuietHours(
  now: Date,
  timezone: string,
  quietStart: string | null,
  quietEnd: string | null
): boolean {
  if (!quietStart || !quietEnd) return false;
  const currentHm = formatInTimeZone(now, timezone, "HH:mm");
  const startHm = quietStart.slice(0, 5);
  const endHm = quietEnd.slice(0, 5);

  if (startHm <= endHm) {
    return currentHm >= startHm && currentHm < endHm;
  }
  // Wraps past midnight (e.g., 22:00 to 07:00)
  return currentHm >= startHm || currentHm < endHm;
}

export async function dispatchDueReminders(now = new Date()): Promise<{
  processed: number;
  pushed: number;
  emailed: number;
  integrations: number;
  integrationErrors: number;
  deferredQuietHours: number;
}> {
  const admin = createSupabaseAdminClient();
  const nowIso = now.toISOString();

  const { data: dueReminders, error } = await admin
    .from("reminders")
    .select("*")
    .is("deleted_at", null)
    .in("status", ["pending", "snoozed"])
    .lte("remind_at", nowIso)
    .limit(100);

  if (error || !dueReminders?.length) {
    return {
      processed: 0,
      pushed: 0,
      emailed: 0,
      integrations: 0,
      integrationErrors: 0,
      deferredQuietHours: 0,
    };
  }

  const vapidPublic = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const vapidPrivate = process.env.VAPID_PRIVATE_KEY?.trim();
  const vapidSubject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:innetcreations@gmail.com";
  if (vapidPublic && vapidPrivate) {
    webpush.setVapidDetails(vapidSubject, vapidPublic, vapidPrivate);
  }

  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const resend = resendApiKey ? new Resend(resendApiKey) : null;
  const emailFrom =
    process.env.EMAIL_FROM?.trim() || "IN NET Calendar <onboarding@resend.dev>";
  const appUrl = getSiteUrl("http://localhost:3000");

  let pushed = 0;
  let emailed = 0;
  let integrations = 0;
  let integrationErrors = 0;
  let deferredQuietHours = 0;

  for (const reminder of dueReminders) {
    const [{ data: profile }, { data: settings }] = await Promise.all([
      admin
        .from("profiles")
        .select("name, timezone")
        .eq("id", reminder.user_id)
        .maybeSingle(),
      admin
        .from("settings")
        .select("quiet_hours_start, quiet_hours_end")
        .eq("user_id", reminder.user_id)
        .maybeSingle(),
    ]);

    const tz = profile?.timezone ?? "UTC";
    if (
      isWithinQuietHours(
        now,
        tz,
        settings?.quiet_hours_start ?? null,
        settings?.quiet_hours_end ?? null
      )
    ) {
      deferredQuietHours += 1;
      continue;
    }

    let itemTitle = "Scheduled reminder";
    let dueLabel = formatInTimeZone(
      new Date(reminder.remind_at),
      tz,
      "MMM d, h:mm a"
    );

    if (reminder.task_id) {
      const { data: task } = await admin
        .from("tasks")
        .select("title, due_at, urgency")
        .eq("id", reminder.task_id)
        .maybeSingle();
      if (task) {
        itemTitle = task.title;
        if (task.due_at) {
          dueLabel = `Due ${formatInTimeZone(
            new Date(task.due_at),
            tz,
            "MMM d, h:mm a"
          )} (${task.urgency})`;
        }
      }
    } else if (reminder.event_id) {
      const { data: ev } = await admin
        .from("events")
        .select("title, start_at")
        .eq("id", reminder.event_id)
        .maybeSingle();
      if (ev) {
        itemTitle = ev.title;
        dueLabel = `Starts ${formatInTimeZone(
          new Date(ev.start_at),
          tz,
          "MMM d, h:mm a"
        )}`;
      }
    }

    let delivered = false;

    scheduleProjectEvent(reminder.user_id, "reminder.due", {
      reminder_id: reminder.id,
      task_id: reminder.task_id,
      event_id: reminder.event_id,
      title: itemTitle,
      body: dueLabel,
      channel: reminder.channel,
    });

    // 0. Deliver to every connected integration (Telegram, WhatsApp, Slack,
    //    Discord, custom webhooks, and Gmail/Outlook for email reminders).
    let integrationEmailDelivered = false;
    try {
      const integrationResult = await sendReminderToConnections({
        db: admin,
        userId: reminder.user_id,
        payload: {
          title: `Reminder: ${itemTitle}`,
          body: dueLabel,
          url: `${appUrl.replace(/\/$/, "")}/today`,
        },
        includeEmail: reminder.channel === "email",
      });
      integrations += integrationResult.delivered;
      integrationErrors += integrationResult.errors.length;
      integrationEmailDelivered = integrationResult.emailDelivered;
      if (integrationResult.delivered > 0) delivered = true;
    } catch (integrationError) {
      integrationErrors += 1;
      console.error("Integration reminder delivery failed:", integrationError);
    }

    // 1. Web Push if requested & VAPID configured
    if (reminder.channel === "push" && vapidPublic && vapidPrivate) {
      const { data: subs } = await admin
        .from("push_subscriptions")
        .select("*")
        .eq("user_id", reminder.user_id);

      for (const sub of subs ?? []) {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: { p256dh: sub.p256dh, auth: sub.auth },
            },
            JSON.stringify({
              title: itemTitle,
              body: dueLabel,
              url: "/today",
            })
          );
          pushed += 1;
          delivered = true;
        } catch {
          // Push failed or expired; fallback below handles delivery.
        }
      }
    }

    // 2. Email fallback via Resend if channel is email (and no connected
    //    Gmail/Outlook handled it) or when no other channel delivered.
    const shouldUseResend =
      reminder.channel === "email" ? !integrationEmailDelivered : !delivered;
    if (shouldUseResend && resend) {
      const { data: authUser } = await admin.auth.admin.getUserById(
        reminder.user_id
      );
      const email = authUser.user?.email;
      if (email) {
        const html = await render(
          ReminderEmail({
            recipientName: profile?.name ?? "there",
            itemTitle,
            dueLabel,
            appUrl,
          })
        );
        await resend.emails.send({
          from: emailFrom,
          to: email,
          subject: `Reminder: ${itemTitle}`,
          html,
        });
        emailed += 1;
        delivered = true;
      }
    }

    // 3. Always record in-app notification row
    await admin.from("notifications").insert({
      user_id: reminder.user_id,
      title: itemTitle,
      body: dueLabel,
      type: "reminder",
      metadata: {
        reminder_id: reminder.id,
        task_id: reminder.task_id,
        event_id: reminder.event_id,
      },
    });

    await admin
      .from("reminders")
      .update({
        status: "sent",
        sent_at: nowIso,
      })
      .eq("id", reminder.id);

    scheduleProjectEvent(reminder.user_id, "reminder.sent", {
      reminder_id: reminder.id,
      task_id: reminder.task_id,
      event_id: reminder.event_id,
      title: itemTitle,
      body: dueLabel,
      channel: reminder.channel,
      sent_at: nowIso,
    });
  }

  return {
    processed: dueReminders.length,
    pushed,
    emailed,
    integrations,
    integrationErrors,
    deferredQuietHours,
  };
}
