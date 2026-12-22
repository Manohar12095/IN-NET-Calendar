import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicContactForm } from "@/components/public/PublicContactForm";

export const dynamic = "force-dynamic";

export default async function ContactPage() {
  const meta = await getPublicSiteMetadata();

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicSiteHeader appName={meta.businessDetails.appName} />
      <main className="mx-auto max-w-3xl px-4 sm:px-6 py-12 space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Contact & Enquiries</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Reach {meta.businessDetails.companyName} ({meta.contactDetails.supportEmail}) for support, regional calendar corrections, or partnerships.
          </p>
        </div>

        <div className="rounded-2xl border border-border bg-card p-6 sm:p-8">
          <PublicContactForm sourcePage="/contact" />
        </div>
      </main>
    </div>
  );
}
