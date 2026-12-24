import type { Metadata } from "next";
import Link from "next/link";
import {
  LegalPageLayout,
  LegalSection,
} from "@/components/public/LegalPageLayout";
import { LEGAL_LAST_UPDATED, SUPPORT_EMAIL } from "@/lib/commercial/legal";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "IN NET Calendar is currently free to use with no payments collected. Read how cancellations and refunds would be handled if paid features are introduced.",
};

export default function RefundPolicyPage() {
  return (
    <LegalPageLayout
      title="Refund & Cancellation Policy"
      subtitle="This policy explains the current free-service position on cancellations and refunds. It applies alongside our Terms of Service."
    >
      <LegalSection title="1. Current free service">
        <p>
          IN NET Calendar is currently offered free of charge under a single
          Free plan. We do not collect any payment, card or bank details, and
          there is no subscription to cancel, renew or refund. You can stop
          using the service or delete your account at any time in Settings.
        </p>
      </LegalSection>

      <LegalSection title="2. If paid features are introduced">
        <p>
          If we introduce optional paid features in future, we will publish the
          applicable prices, billing cycle, cancellation process and refund
          terms — including any money-back or cooling-off window — on this page
          and at checkout before you pay. No charge will be made without your
          explicit consent, and these Terms will be updated before any paid
          offering goes live.
        </p>
        <p>
          Nothing on this page or our Pricing page creates a payment obligation
          today.
        </p>
      </LegalSection>

      <LegalSection title="3. Consumer rights">
        <p>
          Nothing in this policy limits any mandatory rights you have under
          applicable consumer protection law in your country of residence.
        </p>
      </LegalSection>

      <LegalSection title="4. Contact">
        <p>
          Questions about this policy, your account or data deletion can be sent
          to{" "}
          <a
            href={`mailto:${SUPPORT_EMAIL}`}
            className="font-medium text-primary underline underline-offset-2"
          >
            {SUPPORT_EMAIL}
          </a>{" "}
          or through our{" "}
          <Link
            href="/contact"
            className="font-medium text-primary underline underline-offset-2"
          >
            contact form
          </Link>
          . You can also read our{" "}
          <Link
            href="/terms"
            className="font-medium text-primary underline underline-offset-2"
          >
            Terms of Service
          </Link>
          . IN NET CREATIONS, India. Last updated: {LEGAL_LAST_UPDATED}.
        </p>
      </LegalSection>
    </LegalPageLayout>
  );
}
