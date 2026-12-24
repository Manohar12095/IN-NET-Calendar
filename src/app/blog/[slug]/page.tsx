import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import { getPublishedCmsBySlug } from "@/lib/cms/public";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getPublishedCmsBySlug("blog_posts", slug);
  if (!entry) return { title: "Article Not Found" };
  const seo = (entry.seo ?? {}) as Record<string, string>;
  return {
    title: seo.seoTitle || entry.title,
    description: seo.metaDescription || undefined,
    alternates: seo.canonicalUrl ? { canonical: seo.canonicalUrl } : undefined,
  };
}

export default async function BlogDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ lang?: string }>;
}) {
  const [{ slug }, { lang: rawLang }, meta] = await Promise.all([
    params,
    searchParams,
    getPublicSiteMetadata(),
  ]);
  const entry = await getPublishedCmsBySlug("blog_posts", slug);
  if (!entry) notFound();

  const lang = rawLang === "ta" && entry.translation_status === "published" ? "ta" : "en";
  const data = (entry.data ?? {}) as Record<string, string>;
  const tamil = (entry.tamil_data ?? {}) as Record<string, string>;

  const title = lang === "ta" && tamil.title ? tamil.title : entry.title;
  const body = lang === "ta" && tamil.body ? tamil.body : data.body || data.summary || "";

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicSiteHeader
        appName={meta.businessDetails.appName}
        lang={lang}
        showLanguageToggle={entry.translation_status === "published"}
      />
      <article className="mx-auto w-full max-w-3xl flex-1 px-4 sm:px-6 py-12 space-y-6">
        <Link href="/blog" className="text-xs text-primary hover:underline">
          ← Back to Blog
        </Link>
        <h1 className="text-3xl font-bold">{title}</h1>
        {data.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={data.imageUrl}
            alt={data.imageAlt || title}
            className="w-full rounded-xl border border-border object-cover max-h-96"
          />
        ) : null}
        <div className="prose prose-zinc dark:prose-invert max-w-none whitespace-pre-wrap text-sm leading-relaxed">
          {body}
        </div>
      </article>
      <PublicSiteFooter
        appName={meta.businessDetails.appName}
        companyName={meta.businessDetails.companyName}
        cookieConsentEnabled={meta.privacyCookies.cookieConsentEnabled}
      />
    </div>
  );
}
