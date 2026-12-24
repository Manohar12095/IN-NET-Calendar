import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowLeft,
  Brain,
  Calendar,
  Cookie,
  CreditCard,
  Database,
  Eye,
  Globe,
  Mail,
  MapPin,
  Share2,
  ShieldCheck,
  Trash2,
  UserCheck,
} from "lucide-react";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";
import { CookiePreferencesButton } from "@/components/public/CookiePreferencesButton";
import {
  COMPANY_NAME,
  LEGAL_LAST_UPDATED,
  PRODUCT_NAME,
  SUPPORT_EMAIL,
} from "@/lib/commercial/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How IN NET Calendar by IN NET CREATIONS collects, uses, stores, and protects your data.",
};

const LAST_UPDATED = LEGAL_LAST_UPDATED;
const CONTACT_EMAIL = SUPPORT_EMAIL;

export default function PrivacyPolicyPage() {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicSiteHeader appName={PRODUCT_NAME} />
      <main className="mx-auto w-full max-w-4xl flex-1 space-y-8 px-4 py-10 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
          <div>
            <Link
              href="/"
              prefetch={false}
              className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to {PRODUCT_NAME}
            </Link>
            <h1 className="text-3xl font-bold tracking-tight">
              Privacy Policy
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {PRODUCT_NAME} by {COMPANY_NAME} · Last updated {LAST_UPDATED}
            </p>
          </div>
          <a
            href={`mailto:${CONTACT_EMAIL}`}
            className="inline-flex items-center gap-2 rounded-xl border border-border bg-card px-4 py-2 text-xs font-semibold hover:bg-muted"
          >
            <Mail className="h-4 w-4" />
            Contact privacy
          </a>
        </div>

        <p className="text-sm leading-relaxed text-muted-foreground">
          {PRODUCT_NAME} is a personal and commercial planning platform operated
          by {COMPANY_NAME} (&quot;we&quot;, &quot;us&quot;, or &quot;our&quot;).
          This policy explains what information we collect when you use{" "}
          {PRODUCT_NAME}, how we use it, and the choices you have. It should be
          read together with our{" "}
          <Link href="/terms" className="font-medium text-primary underline underline-offset-2">
            Terms of Service
          </Link>
          ,{" "}
          <Link href="/cookies" className="font-medium text-primary underline underline-offset-2">
            Cookie Policy
          </Link>{" "}
          and{" "}
          <Link href="/acceptable-use" className="font-medium text-primary underline underline-offset-2">
            Acceptable Use Policy
          </Link>
          .
        </p>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Database className="h-4 w-4 text-accent" />
            Information we collect
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
            <li>
              <span className="font-medium text-foreground">Account information</span>{" "}
              — your name, email address, and profile photo when you sign up
              with email and password or continue with Google.
            </li>
            <li>
              <span className="font-medium text-foreground">Content you create</span>{" "}
              — tasks, events, reminders, categories, notes, and AI planner
              conversations you store in the workspace.
            </li>
            <li>
              <span className="font-medium text-foreground">Connected integrations</span>{" "}
              — when you connect Telegram, WhatsApp, Gmail, Outlook, Slack,
              Discord, or a custom webhook, we store the connection metadata
              needed to operate it (for example bot username, phone number ID,
              mailbox address, chat ID, or webhook endpoint) and encrypted
              credentials such as OAuth tokens, bot tokens, and app secrets.
              Messages you exchange with the service through those channels and
              email metadata read during inbox sync (sender, subject, snippet)
              are processed to create tasks and deliver reminders.
            </li>
            <li>
              <span className="font-medium text-foreground">Technical data</span>{" "}
              — IP address and request metadata used briefly for rate limiting
              and security, push subscription endpoints if you enable browser
              notifications, and error diagnostics if monitoring is enabled.
            </li>
          </ul>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            How we use information
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
            <li>To provide, sync, and secure your calendar, tasks, and reminders.</li>
            <li>
              To deliver notifications and reminders to the channels and
              mailboxes you explicitly connect.
            </li>
            <li>
              To understand natural-language commands, quick-add entries, and
              timetable imports through the AI features you invoke.
            </li>
            <li>
              To respond to support requests, prevent abuse, and maintain
              reliability.
            </li>
          </ul>
          <p className="text-xs leading-relaxed text-muted-foreground">
            We do not sell your personal information, and we do not use your
            content for advertising.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Brain className="h-4 w-4 text-primary" />
            AI processing
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            When you use the AI planner, quick-add parsing, or timetable import,
            your request and the schedule data relevant to it are sent to our
            configured AI provider (Google Gemini, with Anthropic as a
            fallback) solely to generate the response. AI responses are
            suggestions and may be stored with your conversation history so you
            can review them. Your data is not used to train our own models.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <CreditCard className="h-4 w-4 text-accent" />
            Accounts, signup acceptance &amp; free service
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            When you create an account, we record the date and time you accepted
            our Terms of Service and Privacy Policy, together with the policy
            version, in your account metadata so we can evidence compliance. IN
            NET Calendar is currently offered free of charge and we do not
            collect payment card or bank details. If optional paid features are
            introduced in future, we will update this policy before collecting
            any billing information (such as billing name, organisation, GSTIN,
            invoice or payment reference), and payment card credentials would be
            handled by a payment provider rather than stored in our application
            database.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Mail className="h-4 w-4 text-accent" />
            Google user data (Gmail) and Microsoft Outlook
          </div>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-muted-foreground">
            <li>
              The Gmail integration uses Google OAuth scopes{" "}
              <code className="font-mono">gmail.send</code> and{" "}
              <code className="font-mono">gmail.modify</code>. We use them only
              to send reminder and test emails you request, to read inbox
              messages so they can be turned into tasks, and to mark those
              processed messages as read. OAuth tokens are stored encrypted.
            </li>
            <li>
              IN NET Calendar&apos;s use and transfer to any other app of
              information received from Google APIs will adhere to the{" "}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noreferrer"
                className="font-medium underline underline-offset-2"
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements.
            </li>
            <li>
              If you connect Outlook, the Microsoft Graph permissions{" "}
              <code className="font-mono">User.Read</code>,{" "}
              <code className="font-mono">Mail.Send</code>, and{" "}
              <code className="font-mono">Mail.ReadWrite</code> are used for the
              same reminder and inbox-to-task features.
            </li>
            <li>
              We do not use Gmail or Outlook data for advertising, do not sell
              it, and do not transfer it to third parties except as needed to
              provide these features (our hosting and database providers) or as
              required by law. You can disconnect an integration at any time in
              IN NET Calendar &rarr; Integrations, which removes the stored
              tokens.
            </li>
          </ul>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <MapPin className="h-4 w-4 text-accent" />
            Regional location &amp; optional device permission
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            During onboarding or in Settings, you can manually select your
            country, state or province, district, city or locality, time zone,
            and saved travel locations so IN NET Calendar can personalize public
            holidays, regional festivals, and event recommendations. We record
            whether location fields were provided by you, inferred from region
            selection, or updated via browser geolocation.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Precise browser geolocation is strictly optional and only requested
            when you click a location-detection control and grant your
            browser&apos;s explicit permission prompt. We never silently collect
            background GPS coordinates, and you can switch to manual location
            selection or clear saved travel destinations at any time.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Globe className="h-4 w-4 text-accent" />
            Consent-based visitor analytics &amp; enquiries
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Public CMS pages respect your cookie and analytics consent choice.
            Anonymous page-view metrics (path, referrer host, browser/device
            category, and country/region header when provided by hosting
            infrastructure) are recorded without covert device fingerprinting or
            third-party advertising trackers. When you submit the contact or
            enquiry form, your name, email, subject, message, and response
            history are stored so our team can reply and resolve your request.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Calendar className="h-4 w-4 text-accent" />
            Google Calendar &amp; Microsoft Outlook Calendar sync
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Separate from email integrations, you may optionally connect Google
            Calendar or Microsoft Outlook Calendar via least-privilege OAuth.
            We store encrypted OAuth credentials (AES-256-GCM), external
            calendar mappings, sync tokens, and sync error/conflict logs solely
            to synchronize your authorized calendars and prevent duplicate sync
            loops. Personal event ownership and provider origin remain tracked so
            global calendar updates never overwrite your private events. You can
            disconnect any calendar sync connection at any time in Integrations,
            which revokes tokens and halts background synchronization.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Eye className="h-4 w-4 text-accent" />
            Security monitoring, audit trails &amp; support access controls
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            To protect accounts against unauthorized access, IN NET Calendar
            maintains session metadata, login attempt logs, active device
            sessions, and append-only administrative audit trails. Passwords,
            MFA secrets, OAuth tokens, and private API keys are never exposed in
            administrative views. Any exceptional administrative support
            inspection of user records requires elevated role authorization, an
            explicit support reason code, and creates an immutable audit log
            entry. User-uploaded attachments are stored in private, access-scoped
            buckets within admin-configured file size limits.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Share2 className="h-4 w-4 text-accent" />
            How we share information
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            We share information only with service providers that help us run
            the service: Supabase (authentication and database hosting), Vercel
            (application hosting), our AI providers (Google Gemini and
            Anthropic) when you use AI features, optional error monitoring, and
            the messaging or email platforms you choose to connect. We may also
            disclose information if required by law or to protect the rights
            and safety of our users.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Storage and security
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Data is stored in Supabase with row-level security so each account
            can only access its own records. Integration credentials are
            encrypted at rest with AES-256-GCM, and traffic is served over
            HTTPS. No method of transmission or storage is completely secure,
            so we cannot guarantee absolute security.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Trash2 className="h-4 w-4 text-destructive" />
            Retention and deletion
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            We keep your information while your account is active. Deleted
            tasks, events, and reminders stay in Trash for 30 days before being
            permanently removed. Disconnecting an integration removes its
            stored credentials. You can delete your account from IN NET
            Calendar &rarr; Settings, which deletes your login and associated
            workspace data, or email us at{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="font-medium underline underline-offset-2"
            >
              {CONTACT_EMAIL}
            </a>{" "}
            and we will delete it for you. Backup copies may persist for a
            limited period before being overwritten.
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <UserCheck className="h-4 w-4 text-accent" />
            Your rights and choices
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            You can access and correct your information in the app, export your
            data as JSON or ICS, disconnect integrations, turn off
            notifications, or delete your account at any time. If you have
            questions or want to exercise privacy rights (such as access,
            correction, deletion, or objection), contact us at{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="font-medium underline underline-offset-2"
            >
              {CONTACT_EMAIL}
            </a>
            .
          </p>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Cookie className="h-4 w-4 text-accent" />
            Cookies and local storage
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            We use essential cookies to keep you signed in and protect your
            session. Your browser may store preferences, offline data, and
            push-notification settings locally. Optional analytics run only
            after you accept them, and your consent choice together with the
            policy version is recorded in our consent log. We do not use
            advertising cookies or third-party ad trackers. Read our{" "}
            <Link href="/cookies" className="font-medium text-primary underline underline-offset-2">
              Cookie Policy
            </Link>{" "}
            for details.
          </p>
          <div className="pt-1">
            <CookiePreferencesButton
              showIcon
              label="Manage cookie preferences"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
            />
          </div>
        </section>

        <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            Children, changes, and contact
          </div>
          <p className="text-xs leading-relaxed text-muted-foreground">
            IN NET Calendar is not intended for children under 13 (or the
            minimum age required in your country), and we do not knowingly
            collect their personal information. If we learn that a child has
            provided personal information, we will delete it.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            We may update this policy from time to time. Changes will be posted
            on this page with a new &quot;Last updated&quot; date, and material
            changes will be highlighted in the app.
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            Questions about this policy or your data? Email{" "}
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="font-medium underline underline-offset-2"
            >
              {CONTACT_EMAIL}
            </a>{" "}
            or write to {COMPANY_NAME}, attention: Privacy, India.
          </p>
        </section>
      </main>
      <PublicSiteFooter />
    </div>
  );
}
