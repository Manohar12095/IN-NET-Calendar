import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Calendar, Globe, ShieldCheck, Sparkles, CheckCircle2 } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import { getPublicPageBootstrap } from "@/lib/cms/public";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicContactForm } from "@/components/public/PublicContactForm";
import { ConsentAnalyticsTracker } from "@/components/public/ConsentAnalyticsTracker";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  try {
    const meta = await getPublicSiteMetadata();
    const verification: Metadata["verification"] = {};
    if (meta.seoDefaults.googleVerification) {
      verification.google = meta.seoDefaults.googleVerification;
    }
    if (meta.seoDefaults.bingVerification) {
      verification.other = { "msvalidate.01": meta.seoDefaults.bingVerification };
    }
    return {
      title: meta.seoDefaults.defaultTitle || "IN NET Calendar",
      description:
        meta.seoDefaults.defaultDescription ||
        "AI-connected global calendar & productivity platform — powered by IN NET CREATIONS",
      verification:
        Object.keys(verification).length > 0 ? verification : undefined,
      icons: meta.branding.faviconUrl
        ? { icon: meta.branding.faviconUrl }
        : undefined,
    };
  } catch {
    return {};
  }
}

export default async function RootPage({
  searchParams,
}: {
  searchParams: Promise<{ lang?: string }>;
}) {
  const { lang: rawLang } = await searchParams;
  const lang: "en" | "ta" = rawLang === "ta" ? "ta" : "en";

  if (isSupabaseConfigured()) {
    const supabase = await createSupabaseServerClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      redirect("/dashboard");
    }
  }

  const { meta, sections, faqs, announcements, posts } =
    await getPublicPageBootstrap();

  if (meta.publicHomeMode === "redirect_login") {
    redirect("/login");
  }

  const hero = sections[0];
  const heroData = (hero?.data ?? {}) as Record<string, string>;
  const heroTamil = (hero?.tamil_data ?? {}) as Record<string, string>;

  const heading =
    lang === "ta" && hero?.translation_status === "published" && heroTamil.title
      ? heroTamil.title
      : heroData.heading ||
        hero?.title ||
        "One intelligent calendar for your life, region, and AI tools.";
  const subheading =
    lang === "ta" && hero?.translation_status === "published" && heroTamil.description
      ? heroTamil.description
      : heroData.subheading ||
        "Manage tasks with dynamic urgency, global holidays, Tamil Nadu & worldwide festivals personalized to your region, multi-calendar sharing, Google/Outlook sync, and safe AI planning.";

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col">
      <PublicSiteHeader appName={meta.businessDetails.appName} lang={lang} />

      <main className="flex-1">
        {announcements.length > 0 ? (
          <div className="border-b border-primary/20 bg-primary/10 px-4 py-2 text-center text-xs font-medium text-primary">
            {announcements[0]!.title}
          </div>
        ) : null}

        {/* Hero */}
        <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 md:py-24">
          <div className="max-w-3xl space-y-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-primary/10 px-3 py-1 text-xs font-medium text-primary">
              <Sparkles className="h-3.5 w-3.5" />
              {meta.businessDetails.companyName}
            </span>
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
              {heading}
            </h1>
            <p className="text-lg text-muted-foreground leading-relaxed">
              {subheading}
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/login">
                <Button size="lg">
                  {lang === "ta" ? "டாஷ்போர்டைத் திறக்கவும்" : "Sign In / Get Started"}
                </Button>
              </Link>
              <Link href="/contact">
                <Button size="lg" variant="outline">
                  {lang === "ta" ? "தொடர்பு கொள்ள" : "Send an Enquiry"}
                </Button>
              </Link>
            </div>
          </div>
        </section>

        {/* Capabilities */}
        <section className="border-y border-border/70 bg-muted/30 py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-border bg-card p-6 space-y-2">
              <Globe className="h-6 w-6 text-primary" />
              <h2 className="font-semibold">Global & Regional Intelligence</h2>
              <p className="text-sm text-muted-foreground">
                Location-aware holidays and festivals across global, national, state, and district layers without mixing private personal events.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-6 space-y-2">
              <Calendar className="h-6 w-6 text-primary" />
              <h2 className="font-semibold">Full Scheduling & Sync</h2>
              <p className="text-sm text-muted-foreground">
                9 calendar views, multi-calendar overlays, attendee RSVPs, scheduling links, plus independent Google & Outlook calendar sync.
              </p>
            </div>
            <div className="rounded-xl border border-border bg-card p-6 space-y-2">
              <ShieldCheck className="h-6 w-6 text-primary" />
              <h2 className="font-semibold">Privacy, MCP & Dynamic Urgency</h2>
              <p className="text-sm text-muted-foreground">
                Automated urgency escalation, AI planner assistance, scoped developer APIs & MCP, and explicit location/analytics consent controls.
              </p>
            </div>
          </div>
        </section>

        {/* Latest CMS Posts & FAQs Preview */}
        {posts.length > 0 || faqs.length > 0 ? (
          <section className="mx-auto max-w-6xl px-4 sm:px-6 py-16 grid gap-10 lg:grid-cols-2">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Latest Guides & Updates</h2>
                <Link href="/blog" className="text-xs text-primary hover:underline">
                  View all →
                </Link>
              </div>
              {posts.slice(0, 3).map((post) => (
                <Link
                  key={post.id}
                  href={`/blog/${post.slug}`}
                  className="block rounded-xl border border-border bg-card p-4 hover:border-primary/50 transition"
                >
                  <h3 className="font-medium text-sm">{post.title}</h3>
                  <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                    {String((post.data as Record<string, unknown>).summary ?? "")}
                  </p>
                </Link>
              ))}
              {posts.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Guides & festival insights published from Admin CMS appear here automatically.
                </p>
              ) : null}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold">Frequently Asked Questions</h2>
                <Link href="/faq" className="text-xs text-primary hover:underline">
                  All FAQs →
                </Link>
              </div>
              {faqs.slice(0, 3).map((f) => (
                <div key={f.id} className="rounded-xl border border-border bg-card p-4 space-y-1">
                  <p className="font-medium text-sm flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-primary shrink-0" />
                    {f.title}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {String((f.data as Record<string, unknown>).answer ?? (f.data as Record<string, unknown>).body ?? "")}
                  </p>
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {/* Enquiry Section */}
        <section className="mx-auto max-w-3xl px-4 sm:px-6 pb-20">
          <div className="rounded-2xl border border-border bg-card p-6 sm:p-8 space-y-4">
            <h2 className="text-xl font-bold">Contact {meta.businessDetails.companyName}</h2>
            <p className="text-sm text-muted-foreground">
              Questions about regional calendar packs, API integration, or custom plans? Reach out directly.
            </p>
            <PublicContactForm sourcePage="/" />
          </div>
        </section>
      </main>

      <footer className="border-t border-border/70 py-8 text-center text-xs text-muted-foreground">
        <div className="mx-auto max-w-6xl px-4 flex flex-wrap items-center justify-between gap-4">
          <span>© {new Date().getFullYear()} {meta.businessDetails.companyName}</span>
          <div className="flex gap-4">
            <Link href="/blog" className="hover:text-foreground">Blog</Link>
            <Link href="/faq" className="hover:text-foreground">FAQ</Link>
            <Link href="/contact" className="hover:text-foreground">Contact</Link>
            <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
            <Link href="/docs" className="hover:text-foreground">API Docs</Link>
          </div>
        </div>
      </footer>

      <ConsentAnalyticsTracker
        cookieConsentEnabled={meta.privacyCookies.cookieConsentEnabled}
      />
    </div>
  );
}
