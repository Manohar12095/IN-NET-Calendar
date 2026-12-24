import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import { getPublishedCmsEntries } from "@/lib/cms/public";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";

export const dynamic = "force-dynamic";

export default async function FaqPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang: rawLang } = await searchParams;
  const lang: "en" | "ta" = rawLang === "ta" ? "ta" : "en";
  const [meta, faqs] = await Promise.all([
    getPublicSiteMetadata(),
    getPublishedCmsEntries("faqs"),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicSiteHeader appName={meta.businessDetails.appName} lang={lang} showLanguageToggle />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-bold">
          {lang === "ta" ? "அடிக்கடி கேட்கப்படும் கேள்விகள் (FAQ)" : "Frequently Asked Questions"}
        </h1>
        <div className="space-y-4">
          {faqs.map((f) => {
            const data = (f.data ?? {}) as Record<string, string>;
            const ta = (f.tamil_data ?? {}) as Record<string, string>;
            const useTa = lang === "ta" && f.translation_status === "published";
            return (
              <div key={f.id} className="rounded-xl border border-border bg-card p-5 space-y-2">
                <h2 className="font-semibold text-base">
                  {useTa && ta.title ? ta.title : data.question || f.title}
                </h2>
                <p className="text-sm text-muted-foreground leading-relaxed">
                  {useTa && ta.body ? ta.body : data.answer || data.body || ""}
                </p>
              </div>
            );
          })}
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
