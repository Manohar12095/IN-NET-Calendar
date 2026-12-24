import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalList,
  LegalPageLayout,
  LegalSection,
} from "@/components/public/LegalPageLayout";
import { CookiePreferencesButton } from "@/components/public/CookiePreferencesButton";
import { SUPPORT_EMAIL } from "@/lib/commercial/legal";

export const metadata: Metadata = {
  title: "Cookie Policy",
  description:
    "How IN NET Calendar uses essential cookies, local storage and optional consent-based analytics, and how to change your choices.",
};

export default function CookiePolicyPage() {
  return (
    <LegalPageLayout
      title="Cookie Policy"
      subtitle="This policy explains the cookies, local storage and similar technologies used by IN NET Calendar, and how you can control optional analytics."
    >
      <LegalSection title="1. Our approach">
        <p>
          IN NET Calendar uses only the storage needed to keep you signed in,
          remember your preferences and keep the service secure. Optional
          visitor analytics are off until you explicitly accept them. We do not
          use third-party advertising cookies, cross-site tracking pixels or
          data-broker audiences.
        </p>
        <div className="pt-1">
          <CookiePreferencesButton
            showIcon
            label="Open cookie preferences"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-muted"
          />
        </div>
      </LegalSection>

      <LegalSection title="2. Essential cookies and storage">
        <p>
          These items are required for authentication, security and core
          functionality. They cannot be switched off through our banner, but
          you can clear them through your browser (which will sign you out).
        </p>
        <LegalList>
          <li>
            <span className="font-medium text-foreground">
              Supabase authentication cookies
            </span>{" "}
            — session tokens that keep you signed in to your IN NET Calendar
            account. Set by our authentication provider Supabase on our site;
            typically expire when your session ends or after the refresh period.
          </li>
          <li>
            <span className="font-medium text-foreground">CSRF / origin checks</span>{" "}
            — our API rejects cross-origin state-changing requests using origin
            headers; we do not rely on advertising identifiers for this.
          </li>
          <li>
            <span className="font-medium text-foreground">
              Offline and preference storage
            </span>{" "}
            — browser local storage or IndexedDB may cache calendar data,
            theme, onboarding tour completion and push-notification settings so
            the app works smoothly and offline.
          </li>
          <li>
            <span className="font-medium text-foreground">
              Consent choice
            </span>{" "}
            — <code className="font-mono">innet_analytics_consent_v1</code> in
            local storage remembers whether you accepted or declined optional
            analytics.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. Optional analytics">
        <p>
          If you select &ldquo;Accept Analytics&rdquo;, we store a random
          visitor session identifier (<code className="font-mono">innet_visitor_session_v1</code>{" "}
          in local storage) and send page-view events to our own{" "}
          <code className="font-mono">/api/analytics/visit</code> endpoint. We
          record the page path, referrer host, coarse device/browser category,
          approximate country or region if provided by our hosting provider, and
          session timing to understand which public pages and regional calendars
          are useful. Analytics data is stored in our own Supabase database and
          is not sold or shared with advertisers.
        </p>
        <p>
          We do not use analytics to build advertising profiles or to
          fingerprint your device. Declining analytics has no effect on your
          ability to use IN NET Calendar. If you accept and later change your
          mind, use the cookie preferences control above; your choice is saved
          immediately and recorded in our consent log.
        </p>
      </LegalSection>

      <LegalSection title="4. Third-party sign-in and integrations">
        <p>
          If you choose &ldquo;Continue with Google&rdquo;, Google may set
          cookies or process data under its own policies during the OAuth flow.
          Similarly, if you connect Gmail, Google Calendar, Outlook, Telegram or
          WhatsApp inside the app, those providers process data under their own
          terms and cookie policies. Those integrations are optional and only
          activated at your request.
        </p>
      </LegalSection>

      <LegalSection title="5. Do Not Track and browser controls">
        <p>
          Most browsers let you block or delete cookies and local storage. If
          you block essential authentication cookies, you will not be able to
          sign in. Because we do not run third-party advertising trackers, our
          service does not respond differently to Do Not Track signals beyond
          honouring your analytics consent choice.
        </p>
      </LegalSection>

      <LegalSection title="6. Changes and contact">
        <p>
          We will update this page if we add or change cookies or analytics
          tools and revise the &ldquo;Last updated&rdquo; date above. Material
          changes will be communicated where appropriate. Questions? Email{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-medium text-primary underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          or read our{" "}
          <Link
            href="/privacy"
            className="font-medium text-primary underline underline-offset-2"
          >
            Privacy Policy
          </Link>
          .
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
