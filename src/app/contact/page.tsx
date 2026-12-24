import type { Metadata } from "next";
import Link from "next/link";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";
import { PublicContactForm } from "@/components/public/PublicContactForm";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Contact & Support",
  description:
    "Contact IN NET CREATIONS for IN NET Calendar support, regional calendar corrections, accessibility feedback or partnership enquiries. IN NET Calendar is free to use.",
};

export default async function ContactPage() {
  const meta = await getPublicSiteMetadata();

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicSiteHeader appName={meta.businessDetails.appName} />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 sm:px-6 py-12 space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Contact &amp; Enquiries</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Reach {meta.businessDetails.companyName} (
            {meta.contactDetails.supportEmail}) for support, regional calendar
            corrections, accessibility feedback or partnership enquiries. IN NET
            Calendar is free to use — there is no plan activation or payment
            required.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
          <PublicContactForm sourcePage="/contact" />
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 text-xs leading-relaxed text-muted-foreground space-y-1.5">
          <p className="font-semibold text-foreground">Before you write</p>
          <p>
            For support response targets and what is included, see{" "}
            <Link
              href="/support"
              className="font-medium text-primary underline underline-offset-2"
            >
              Support &amp; Service Levels
            </Link>
            . For our current free-service policy, see{" "}
            <Link
              href="/refund-policy"
              className="font-medium text-primary underline underline-offset-2"
            >
              Refund &amp; Cancellation Policy
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              className="font-medium text-primary underline underline-offset-2"
            >
              Privacy Policy
            </Link>
            . Never send passwords, MFA codes, card details or full API keys.
          </p>
        </div>
      </main>
      <PublicSiteFooter
        appName={meta.businessDetails.appName}
        companyName={meta.businessDetails.companyName}
        cookieConsentEnabled={meta.privacyCookies.cookieConsentEnabled}
      />
    </div>
  );
}
