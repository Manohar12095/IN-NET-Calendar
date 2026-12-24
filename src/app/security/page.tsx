import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalList,
  LegalPageLayout,
  LegalSection,
} from "@/components/public/LegalPageLayout";
import { SUPPORT_EMAIL } from "@/lib/commercial/legal";

export const metadata: Metadata = {
  title: "Security & Trust",
  description:
    "How IN NET Calendar protects accounts and data: encryption, access controls, row-level security, admin MFA, monitoring, backups and responsible disclosure.",
};

export default function SecurityPage() {
  return (
    <LegalPageLayout
      title="Security & Trust"
      subtitle="Security is a continuous process, not a one-time claim. This page summarises the controls currently in place, how we handle incidents, and how to report a vulnerability."
      contactLabel="Report a security issue"
    >
      <LegalSection title="1. Data protection in transit and at rest">
        <LegalList>
          <li>
            All public traffic is served over HTTPS with HSTS enabled, and we
            set strict browser security headers including Content-Security-Policy,
            frame-ancestors protection, referrer policy and permissions policy.
          </li>
          <li>
            Account data is stored in Supabase (PostgreSQL) with row-level
            security policies on user-owned tables so one account cannot read or
            modify another account&apos;s records.
          </li>
          <li>
            Integration secrets such as OAuth refresh tokens, bot tokens and app
            secrets are encrypted at rest using AES-256-GCM before storage.
          </li>
          <li>
            Passwords are hashed and managed by Supabase Auth; we never store
            plaintext passwords or display MFA secrets in administrative views.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="2. Account and administrative access controls">
        <LegalList>
          <li>
            Human authentication uses Supabase Auth with email verification,
            secure password reset links and Google OAuth where enabled.
          </li>
          <li>
            Administrative access is separated from the public app behind a
            non-public portal path with role-based permissions, session
            timeouts, origin checks, rate limiting and mandatory TOTP MFA for
            privileged accounts.
          </li>
          <li>
            Administrative actions such as suspending users, revoking sessions
            and exceptional support inspection are written to an append-only
            audit log; support inspection also requires an explicit reason code
            recorded in a separate support-access log.
          </li>
          <li>
            The public signup flow requires explicit acceptance of our Terms of
            Service and Privacy Policy, and the acceptance timestamp and policy
            version are stored in account metadata.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. Application hardening and abuse prevention">
        <LegalList>
          <li>
            API routes validate input with strict schemas, enforce request body
            size limits and verify same-origin headers for state-changing
            requests.
          </li>
          <li>
            Sensitive and public endpoints are rate-limited. When Upstash Redis
            is configured, limits are distributed across server instances;
            otherwise a bounded in-memory fallback applies.
          </li>
          <li>
            Visitor analytics only run with consent, and our public site does
            not include third-party advertising trackers.
          </li>
          <li>
            Machine API keys use a scoped permission model, are stored as
            Argon2id hashes, and self-registered agent identities remain
            unlinked with no data access until explicitly approved by a human
            account owner.
          </li>
          <li>
            Data export and deletion are self-service from Settings, and account
            deletion requires matching email confirmation.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="4. Monitoring, backups and resilience">
        <LegalList>
          <li>
            Application errors can be reported to Sentry when monitoring is
            configured in the production environment.
          </li>
          <li>
            Our live status and health endpoint reports application and database
            availability at{" "}
            <Link
              href="/status"
              className="font-medium text-primary underline underline-offset-2"
            >
              /status
            </Link>{" "}
            and <code className="font-mono">/api/health</code>.
          </li>
          <li>
            Database backups and point-in-time recovery are provided through our
            Supabase plan, and encrypted credentials and environment variables
            are managed through our hosting provider&apos;s secret store.
          </li>
          <li>
            We maintain an internal incident response runbook covering triage,
            containment, credential rotation, customer notification and
            post-incident review.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="5. Subprocessors">
        <p>
          We rely on a small set of infrastructure providers to operate the
          service, including Supabase (authentication, database and storage),
          Vercel (application hosting and edge network), Google Gemini /
          Anthropic (AI responses when you use AI features, if configured),
          optional Sentry error monitoring, optional Upstash Redis rate
          limiting, and optional email or messaging providers you connect. The{" "}
          <Link
            href="/privacy"
            className="font-medium text-primary underline underline-offset-2"
          >
            Privacy Policy
          </Link>{" "}
          describes what data is shared with each category.
        </p>
      </LegalSection>

      <LegalSection title="6. Compliance posture">
        <p>
          IN NET Calendar is operated from India and is designed with privacy
          and security practices aligned to applicable Indian law, including the
          Digital Personal Data Protection Act, 2023. We are not currently
          certified under ISO 27001, SOC 2 or PCI DSS, and we do not claim those
          certifications. IN NET Calendar is currently free to use and we do not
          collect card or bank details. If paid features are introduced in
          future, card data will be handled by a PCI DSS compliant provider and
          will not be stored on our servers.
        </p>
      </LegalSection>

      <LegalSection title="7. Responsible disclosure">
        <p>
          If you believe you have found a security vulnerability, please email{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Security%20Disclosure`}
            className="font-medium text-primary underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          with the subject &ldquo;Security Disclosure&rdquo;. Include a clear
          description, steps to reproduce and any proof-of-concept. Please avoid
          privacy violations, data destruction, denial-of-service testing or
          public disclosure until we have had a reasonable opportunity to
          investigate and remediate. Good-faith research conducted under these
          rules will not be pursued by us for terms-of-service violations.
        </p>
      </LegalSection>

      <LegalSection title="8. Incident notification">
        <p>
          If a security incident affects the confidentiality or integrity of
          your personal data, we will investigate promptly, take reasonable
          steps to mitigate harm, and notify affected users and authorities as
          required by applicable law, including the Data Protection Board of
          India where relevant. You can report suspected account compromise at
          any time to{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-medium text-primary underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>
          .
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
