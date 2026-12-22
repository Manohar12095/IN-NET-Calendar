import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import { getPublishedCmsBySlug } from "@/lib/cms/public";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const entry = await getPublishedCmsBySlug("custom_pages", slug);
  if (!entry) return { title: "Page Not Found" };
  const seo = (entry.seo ?? {}) as Record<string, string>;
  return {
    title: seo.seoTitle || entry.title,
    description: seo.metaDescription || undefined,
  };
}

export default async function CustomCmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const [{ slug }, meta] = await Promise.all([params, getPublicSiteMetadata()]);
  const entry = await getPublishedCmsBySlug("custom_pages", slug);
  if (!entry) notFound();

  const data = (entry.data ?? {}) as Record<string, string>;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <PublicSiteHeader appName={meta.businessDetails.appName} />
      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-12 space-y-6">
        <h1 className="text-3xl font-bold">{entry.title}</h1>
        <div className="prose prose-zinc dark:prose-invert max-w-none whitespace-pre-wrap text-sm leading-relaxed">
          {data.body || data.summary || ""}
        </div>
      </main>
    </div>
  );
}
