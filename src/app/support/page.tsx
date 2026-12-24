import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, LifeBuoy, ShieldCheck } from "lucide-react";
import { LegalPageLayout, LegalSection } from "@/components/public/LegalPageLayout";

import { FREE_PLAN } from "@/lib/commercial/plans";
import { SUPPORT_EMAIL } from "@/lib/commercial/legal";

export const metadata: Metadata = {
  title: "Support & Service Levels",
  description:
    "How to reach IN NET Calendar support, free-plan response-time targets, supported request types, maintenance practices and escalation.",
};

const SUPPORT_HOURS = [
  { label: "Support channel", value: "Email and contact form" },
  { label: "Support hours", value: "Monday to Friday, 10:00–18:00 IST (excluding Indian public holidays)" },
  { label: "Plan", value: "Free — no payment required" },
  { label: "First response target", value: "Within 2 business days" },
];

export default function SupportPage() {
  return (
    <LegalPageLayout
      title="Support & Service Levels"
      subtitle="Practical support commitments for IN NET Calendar, including how to reach us, what is included and how incidents are handled."
      contactLabel="Email support"
    >
      <LegalSection title="1. How to contact support">
        <div className="flex items-start gap-3 text-xs">
          <LifeBuoy className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
          <div className="space-y-2">
            <p>
              Email{" "}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-medium text-primary underline underline-offset-2"
              >
                {SUPPORT_EMAIL}
              </a>{" "}
              or submit our{" "}
              <Link
                href="/contact"
                className="font-medium text-primary underline underline-offset-2"
              >
                contact form
              </Link>
              . Include your account email, a clear description of the issue,
              steps to reproduce, expected vs actual behaviour, and screenshots
              where helpful. For calendar data corrections, include the holiday
              or festival name, country/state, and the source you are comparing
              against.
            </p>
            <p>
              Never send passwords, MFA codes, full API keys, OAuth secrets or
              card details by email or chat. We will never ask for those.
            </p>
          </div>
        </div>
      </LegalSection>

      <LegalSection title="2. Response-time targets">
        <p>
          The table below shows our target time to send a first human response
          during support hours. Response targets are goals, not guaranteed
          service levels, unless a separately signed order form says otherwise.
        </p>
        <div className="overflow-hidden rounded-xl border border-border">
          <table className="w-full text-left text-xs">
            <thead className="bg-muted/40 text-foreground">
              <tr>
                <th className="px-3 py-2.5 font-medium">Plan</th>
                <th className="px-3 py-2.5 font-medium">Price</th>
                <th className="px-3 py-2.5 font-medium">First response target</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              <tr>
                <td className="px-3 py-2.5 font-medium text-foreground">
                  {FREE_PLAN.name}
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">
                  Free (₹0)
                </td>
                <td className="px-3 py-2.5 text-muted-foreground">
                  {FREE_PLAN.supportTarget}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted-foreground">
          Hours are calculated from the time your request arrives during support
          hours. Requests received outside support hours are treated as received
          on the next business day.
        </p>
      </LegalSection>

      <LegalSection title="3. What support covers">
        <div className="grid gap-3 sm:grid-cols-2 text-xs">
          <div className="rounded-xl border border-border p-3 space-y-2">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              Included
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Account access, sign-in and MFA issues</li>
              <li>Troubleshooting calendar views, tasks and reminders</li>
              <li>ICS feed, export and data deletion questions</li>
              <li>Regional holiday / festival data corrections</li>
              <li>Integration connection setup assistance where supported</li>
              <li>Questions about the free plan, data export or account deletion</li>
              <li>API key, webhook and MCP usage questions</li>
            </ul>
          </div>
          <div className="rounded-xl border border-border p-3 space-y-2">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <ShieldCheck className="h-4 w-4 text-primary" />
              Not included
            </p>
            <ul className="list-disc space-y-1 pl-4">
              <li>Building custom software or automations on your behalf (available separately)</li>
              <li>Managing your third-party Google, Microsoft, Meta or Telegram accounts</li>
              <li>Data recovery from sources outside our backups</li>
              <li>Support for modified, self-hosted or unauthorised forks</li>
              <li>Responding to spam, abusive or threatening requests</li>
              <li>Emergency phone support unless agreed in writing</li>
            </ul>
          </div>
        </div>
      </LegalSection>

      <LegalSection title="4. Service availability and maintenance">
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
          <li>
            We aim to keep IN NET Calendar available 24×7 and continuously
            monitor application health. Current operational status is shown at{" "}
            <Link
              href="/status"
              className="font-medium text-primary underline underline-offset-2"
            >
              /status
            </Link>
            .
          </li>
          <li>
            Planned maintenance is normally scheduled during low-traffic hours
            (IST) and, where practicable, announced in advance. Emergency
            maintenance may occur without notice to protect security or data
            integrity.
          </li>
          <li>
            Unless a separately signed order form states otherwise, the free
            service does not include a contractual uptime percentage, service
            credits or penalties. Third-party outages (for example Supabase,
            Vercel, Google or Meta) are outside our control.
          </li>
          <li>
            If you need a formal SLA with availability targets, incident
            notification commitments or a named account contact, contact us to
            discuss a written agreement.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="5. Priority and escalation">
        <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
          <li>
            <span className="font-medium text-foreground">P1 — Critical:</span>{" "}
            service unavailable, suspected security incident, or widespread data
            loss affecting your account. We aim to acknowledge P1 reports as soon
            as possible during support hours and prioritise them ahead of other
            requests.
          </li>
          <li>
            <span className="font-medium text-foreground">P2 — High:</span> core
            feature impaired with no reasonable workaround (for example
            sign-in, sync or reminders failing).
          </li>
          <li>
            <span className="font-medium text-foreground">P3 — Normal:</span>{" "}
            non-blocking bugs, account questions, data corrections and feature
            requests.
          </li>
          <li>
            If a response misses the target, reply to the same email thread with
            &ldquo;Escalation&rdquo; in the subject so it is reviewed by the
            account owner.
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="6. Support hours at a glance">
        <div className="grid gap-2 sm:grid-cols-2">
          {SUPPORT_HOURS.map((item) => (
            <div
              key={item.label}
              className="rounded-xl border border-border p-3 text-xs"
            >
              <p className="flex items-center gap-1.5 font-semibold text-foreground">
                <Clock className="h-3.5 w-3.5 text-primary" />
                {item.label}
              </p>
              <p className="mt-1 text-muted-foreground">{item.value}</p>
            </div>
          ))}
        </div>
        <p className="pt-1 text-xs text-muted-foreground">
          For legal terms governing use of the service, see our{" "}
          <Link
            href="/terms"
            className="font-medium text-primary underline underline-offset-2"
          >
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link
            href="/refund-policy"
            className="font-medium text-primary underline underline-offset-2"
          >
            Refund &amp; Cancellation Policy
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
