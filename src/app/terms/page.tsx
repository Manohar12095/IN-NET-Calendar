import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalList,
  LegalPageLayout,
  LegalSection,
} from "@/components/public/LegalPageLayout";
import { GOVERNING_COURTS, GOVERNING_LAW, SUPPORT_EMAIL } from "@/lib/commercial/legal";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms governing use of IN NET Calendar, including accounts, the free service, AI features, acceptable use, liability and governing law.",
};

export default function TermsPage() {
  return (
    <LegalPageLayout
      title="Terms of Service"
      subtitle="These Terms govern your access to and use of IN NET Calendar, including the free plan, developer APIs, and connected integrations."
    >
      <LegalSection title="1. Agreement to these Terms">
        <p>
          IN NET Calendar is operated by IN NET CREATIONS (&quot;we&quot;,
          &quot;us&quot;, or &quot;our&quot;), India. By creating an account or
          accessing or using IN NET Calendar, you
          agree to these Terms of Service, our Privacy Policy, Cookie Policy,
          Acceptable Use Policy and Refund and Cancellation Policy. If you use
          the service for an organisation, you confirm that you have authority
          to bind that organisation.
        </p>
        <p>
          If you do not agree to these Terms, do not use the service. Any
          additional written terms we agree with you (for example for a custom
          integration or pilot) form part of these Terms and control if they
          conflict with this page.
        </p>
      </LegalSection>

      <LegalSection title="2. Eligibility and account security">
        <LegalList>
          <li>
            You must be at least 13 years old, or the minimum age required in
            your country. If you are under 18, you may use the service only with
            the involvement of a parent or legal guardian.
          </li>
          <li>
            Provide accurate account information and keep it updated. You are
            responsible for safeguarding your password, MFA codes, API keys and
            connected integrations.
          </li>
          <li>
            Do not share your account credentials or API keys with unauthorised
            persons. Notify us promptly at {SUPPORT_EMAIL} if you suspect
            unauthorised access.
          </li>
          <li>
            We may suspend or terminate accounts that are compromised, abusive,
            or used in violation of these Terms or applicable law.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="3. The service">
        <p>
          IN NET Calendar provides a personal and commercial planning platform
          that may include calendar views, tasks, reminders, regional and global
          festival catalogs, calendar subscriptions, AI planner features, email
          and messaging integrations, calendar sync, and developer APIs or MCP
          access. Features are currently provided in a single free plan and may
          evolve over time.
        </p>
        <p>
          Early access, preview or beta features are provided for evaluation and
          may be changed, limited or withdrawn. Third-party services you choose
          to connect (for example Google, Microsoft, Telegram, WhatsApp, or
          Supabase authentication) are governed by their own terms and policies.
        </p>
      </LegalSection>

      <LegalSection title="4. Acceptable use">
        <p>
          You must use IN NET Calendar lawfully and responsibly. Our{" "}
          <Link
            href="/acceptable-use"
            className="font-medium text-primary underline underline-offset-2"
          >
            Acceptable Use Policy
          </Link>{" "}
          is incorporated into these Terms and lists prohibited conduct,
          including spam, abusive messaging, unauthorised access attempts,
          malware, illegal content, intellectual property infringement and
          excessive automated load. We may throttle, suspend or terminate
          accounts to protect the service, users or third parties.
        </p>
      </LegalSection>

      <LegalSection title="5. Your content and licence to us">
        <LegalList>
          <li>
            You retain ownership of the events, tasks, notes, reminders,
            calendar data and other content you create or upload (&quot;Your
            Content&quot;).
          </li>
          <li>
            You grant us a limited, worldwide, non-exclusive licence to host,
            copy, process, transmit, display and back up Your Content solely to
            operate, secure and provide the service to you, including when you
            invoke AI features or connect integrations.
          </li>
          <li>
            You are responsible for having the rights and consents needed to
            upload or connect Your Content, including attendee details and
            mailbox data.
          </li>
          <li>
            If you provide feedback or suggestions, we may use them without
            restriction or obligation to you.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="6. AI features and outputs">
        <p>
          AI planner, quick-add parsing, timetable import and related features
          process your prompts and relevant schedule data through our configured
          AI providers to generate suggestions. AI outputs can be inaccurate,
          incomplete or unsuitable for your circumstances. You are responsible
          for reviewing outputs before relying on them. AI features are not a
          substitute for professional legal, medical, financial or safety
          advice. We do not use your content to train our own models.
        </p>
      </LegalSection>

      <LegalSection title="7. Free service and future features">
        <LegalList>
          <li>
            IN NET Calendar is currently offered free of charge under a single
            plan described on our{" "}
            <Link
              href="/pricing"
              className="font-medium text-primary underline underline-offset-2"
            >
              Pricing page
            </Link>
            . No payment, card details or subscription are required.
          </li>
          <li>
            We do not collect card or bank details today. If we introduce
            optional paid features in future, we will publish the prices, tax
            treatment, billing terms and cancellation or refund terms on this
            site before any charge is made, and will not charge you without your
            explicit consent.
          </li>
          <li>
            Features of the free service may be added, changed or limited for
            operational, fair-use, security or legal reasons. Where a change
            materially reduces the free service, we will give reasonable notice
            on this site or by email where practicable.
          </li>
          <li>
            Nothing on the Pricing page or elsewhere creates an obligation to
            pay for the service unless you separately agree in writing to a paid
            offering.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection title="8. Third-party integrations and services">
        <p>
          You may connect third-party accounts such as Google Gmail and
          Calendar, Microsoft Outlook, Telegram, WhatsApp or custom webhooks.
          You authorise us to access and process data through those integrations
          only as needed to provide the features you enable. We are not
          responsible for third-party outages, policy changes, API limits, or
          the acts and omissions of third-party providers. You can disconnect an
          integration in the app at any time.
        </p>
      </LegalSection>

      <LegalSection title="9. Availability, maintenance and support">
        <p>
          We aim to provide reliable service and follow the response targets in
          our{" "}
          <Link
            href="/support"
            className="font-medium text-primary underline underline-offset-2"
          >
            Support and SLA policy
          </Link>
          . Unless a separately signed order form states otherwise, the service
          is provided on a best-effort basis, planned maintenance may temporarily
          interrupt access, and any availability target is a goal rather than a
          guarantee with service credits. We may modify, suspend or discontinue
          features with reasonable notice where practicable.
        </p>
      </LegalSection>

      <LegalSection title="10. Suspension and termination">
        <p>
          You may stop using the service and delete your account at any time in
          Settings or by contacting us. We may suspend or terminate access if
          you materially breach these Terms, create security or legal risk, or
          if required by law. Where practicable we will give notice and an
          opportunity to export data. Sections that by their nature should
          survive termination, including intellectual property, disclaimers,
          limitation of liability and governing law, will survive.
        </p>
      </LegalSection>

      <LegalSection title="11. Intellectual property">
        <p>
          The service, software, interface, design, global and regional calendar
          compilations, documentation, and IN NET Calendar and IN NET CREATIONS
          names and logos are owned by or licensed to IN NET CREATIONS and are
          protected by applicable intellectual property laws. Except for the
          limited right to use the service under these Terms, no rights are
          granted to you. You may not reverse engineer, scrape, resell,
          sublicense or white-label the service except as expressly permitted in
          a written agreement.
        </p>
      </LegalSection>

      <LegalSection title="12. Disclaimers">
        <p>
          To the maximum extent permitted by law, the service is provided
          &quot;as is&quot; and &quot;as available&quot;, without warranties of
          merchantability, fitness for a particular purpose, accuracy,
          non-infringement or uninterrupted availability. Calendar, holiday and
          festival data, including regional dates and observances, are provided
          for planning convenience and may contain errors; verify important
          dates independently. Nothing in these Terms excludes warranties or
          rights that cannot be excluded under applicable consumer law.
        </p>
      </LegalSection>

      <LegalSection title="13. Limitation of liability">
        <p>
          To the maximum extent permitted by law, IN NET CREATIONS will not be
          liable for indirect, incidental, special, consequential, exemplary or
          punitive damages, or for loss of profits, revenue, data, goodwill or
          business opportunity, even if advised of the possibility. Our total
          aggregate liability for claims relating to the service will not exceed
          INR 5,000. These limits do not apply to fraud, wilful misconduct, death or
          personal injury, or any liability that cannot legally be limited.
        </p>
      </LegalSection>

      <LegalSection title="14. Indemnity">
        <p>
          You agree to indemnify and hold harmless IN NET CREATIONS from claims,
          liabilities, damages and reasonable legal costs arising from your
          breach of these Terms, your misuse of the service, Your Content, or
          your violation of another person&apos;s rights or applicable law. This
          does not apply to the extent a claim results from our own negligence
          or breach.
        </p>
      </LegalSection>

      <LegalSection title="15. Changes to these Terms">
        <p>
          We may update these Terms from time to time. We will post the revised
          Terms on this page with a new &quot;Last updated&quot; date and, for
          material changes, provide reasonable advance notice by email or in the
          app where practicable. Continued use after the effective date means you
          accept the updated Terms. If you do not agree, you may stop using the
          service and delete your account.
        </p>
      </LegalSection>

      <LegalSection title="16. Governing law and disputes">
        <p>
          These Terms are governed by {GOVERNING_LAW}, without regard to
          conflict-of-law rules. Before filing a claim, you agree to contact us
          at {SUPPORT_EMAIL} and attempt to resolve the dispute in good faith
          for at least 30 days. Subject to mandatory consumer protections and
          any law that requires a different forum, {GOVERNING_COURTS} will have
          exclusive jurisdiction. Nothing prevents either party
          from seeking urgent injunctive relief to protect intellectual property
          or service security.
        </p>
      </LegalSection>

      <LegalSection title="17. Contact">
        <p>
          Questions about these Terms or the free service? Email{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-medium text-primary underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          or use our{" "}
          <Link
            href="/contact"
            className="font-medium text-primary underline underline-offset-2"
          >
            contact form
          </Link>
          . IN NET CREATIONS, India.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
