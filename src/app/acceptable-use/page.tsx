import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalList,
  LegalPageLayout,
  LegalSection,
} from "@/components/public/LegalPageLayout";
import { SUPPORT_EMAIL } from "@/lib/commercial/legal";

export const metadata: Metadata = {
  title: "Acceptable Use Policy",
  description:
    "Rules for using IN NET Calendar, APIs, AI features, messaging integrations and public pages safely and lawfully.",
};

export default function AcceptableUsePage() {
  return (
    <LegalPageLayout
      title="Acceptable Use Policy"
      subtitle="This policy keeps IN NET Calendar safe, reliable and lawful for everyone. It applies to web and mobile use, APIs and MCP access, webhooks, and connected messaging or email channels."
    >
      <LegalSection title="1. General standard">
        <p>
          Use IN NET Calendar only for lawful personal or internal business
          planning, and only with data and accounts you are authorised to use.
          You are responsible for activity under your account, API keys, agent
          identities and connected integrations. This policy is part of our{" "}
          <Link
            href="/terms"
            className="font-medium text-primary underline underline-offset-2"
          >
            Terms of Service
          </Link>
          .
        </p>
      </LegalSection>

      <LegalSection title="2. Prohibited content and conduct">
        <LegalList>
          <li>
            Illegal content or activity, including child sexual abuse material,
            human trafficking, credible threats of violence, terrorism, or
            non-consensual intimate imagery.
          </li>
          <li>
            Harassment, hate speech, doxxing, impersonation, phishing, fraud,
            deceptive schemes, or infringement of intellectual property or
            privacy rights.
          </li>
          <li>
            Spam or unsolicited bulk messages through reminders, email, Gmail,
            WhatsApp, Telegram, webhooks or any other channel. You must comply
            with anti-spam laws and the terms of connected platforms, including
            Meta WhatsApp Business rules and Google API policies.
          </li>
          <li>
            Malware, ransomware, viruses, malicious scripts, or attempts to
            disrupt or overload the service, other users, or third-party
            providers.
          </li>
          <li>
            Unauthorised access attempts, credential stuffing, password
            guessing, probing, scanning or testing the vulnerability of our
            systems or other users&apos; accounts without written authorisation.
          </li>
          <li>
            Scraping, harvesting, crawling or bulk exporting public calendar
            data or other users&apos; information except through our documented
            APIs and within your authorised permissions.
          </li>
          <li>
            Reverse engineering, decompiling or circumventing security controls,
            rate limits, plan limits, or access restrictions.
          </li>
          <li>
            Using the service to develop or train a competing calendar, holiday
            dataset or AI model from our compilations without a written licence.
          </li>
          <li>
            Cryptocurrency mining, high-volume automated data processing, or
            reselling, sublicensing or white-labelling the service without a
            written agreement.
          </li>
          <li>
            Storing or processing another person&apos;s sensitive data, including
            health records, financial account credentials or government IDs,
            without lawful authority and appropriate safeguards.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. AI feature use">
        <p>
          Do not use AI planner, quick-add parsing, timetable import or related
          features to create abusive, deceptive, discriminatory or illegal
          content, to generate spam, or to attempt prompt injection against our
          systems or third-party providers. AI outputs may be inaccurate; you are
          responsible for reviewing them before use, as described in our Terms.
        </p>
      </LegalSection>

      <LegalSection title="4. API, MCP and webhook fair use">
        <LegalList>
          <li>
            Keep API keys and access links confidential. Do not publish keys in
            public repositories, client-side code or shared documents. Revoke a
            key immediately if compromised.
          </li>
          <li>
            Respect documented rate limits and plan quotas. Automated agents
            must use appropriate back-off and idempotency handling rather than
            retrying aggressively.
          </li>
          <li>
            Inbound and outbound webhooks must not be used to deliver spam,
            malware or unlawful content. You are responsible for the endpoints
            you configure and the tokens you share with them.
          </li>
          <li>
            We may throttle or suspend keys, agents or webhooks that threaten
            platform stability or abuse fair-use allowances.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="5. Messaging and email integrations">
        <p>
          When you connect Gmail, Outlook, Telegram or WhatsApp, you must comply
          with the provider&apos;s policies and applicable messaging consent
          rules. You may not use connected channels to send unsolicited
          marketing, bulk messages, or messages to people who have not opted in.
          Reminders and test messages must be sent only to recipients who expect
          them. We may disconnect integrations or restrict accounts that trigger
          provider abuse complaints or policy violations.
        </p>
      </LegalSection>

      <LegalSection title="6. Security research">
        <p>
          We welcome good-faith security research that avoids privacy
          violations, service disruption and data destruction. Do not access
          other users&apos; accounts or data, do not run denial-of-service or
          automated scanning against production, and give us reasonable time to
          fix an issue before public disclosure. Report findings to{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Security%20Disclosure`}
            className="font-medium text-primary underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          with the subject &quot;Security Disclosure&quot;. See our{" "}
          <Link
            href="/security"
            className="font-medium text-primary underline underline-offset-2"
          >
            Security and Trust page
          </Link>{" "}
          for more detail.
        </p>
      </LegalSection>

      <LegalSection title="7. Enforcement and reporting abuse">
        <p>
          We may investigate suspected violations and take proportionate action,
          including warnings, content removal, rate limiting, suspension,
          termination, and reporting to law enforcement where required. If you
          believe content or activity on the service violates this policy, report
          it to{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}?subject=Abuse%20Report`}
            className="font-medium text-primary underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          with enough detail for us to review. Accounts terminated for a
          material violation are not eligible for refunds except as required by
          law or stated in our Refund Policy.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
