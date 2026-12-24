import type { MetadataRoute } from "next";
import { getPublicEnv } from "@/lib/env";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import { getPublishedCmsEntries } from "@/lib/cms/public";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const siteUrl = getPublicEnv().siteUrl.replace(/\/$/, "");
  const meta = await getPublicSiteMetadata();

  if (!meta.seoDefaults.enableSitemap) {
    return [];
  }

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: `${siteUrl}/`, changeFrequency: "daily", priority: 1 },
    { url: `${siteUrl}/pricing`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${siteUrl}/blog`, changeFrequency: "daily", priority: 0.8 },
    { url: `${siteUrl}/faq`, changeFrequency: "weekly", priority: 0.7 },
    { url: `${siteUrl}/contact`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${siteUrl}/docs`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${siteUrl}/status`, changeFrequency: "daily", priority: 0.4 },
    { url: `${siteUrl}/security`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/support`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/privacy`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/terms`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${siteUrl}/cookies`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/refund-policy`, changeFrequency: "monthly", priority: 0.4 },
    { url: `${siteUrl}/acceptable-use`, changeFrequency: "monthly", priority: 0.4 },
  ];

  const [posts, customPages] = await Promise.all([
    getPublishedCmsEntries("blog_posts"),
    getPublishedCmsEntries("custom_pages"),
  ]);

  const postUrls: MetadataRoute.Sitemap = posts.map((p) => ({
    url: `${siteUrl}/blog/${p.slug}`,
    lastModified: new Date(p.updated_at),
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  const pageUrls: MetadataRoute.Sitemap = customPages.map((p) => ({
    url: `${siteUrl}/p/${p.slug}`,
    lastModified: new Date(p.updated_at),
    changeFrequency: "weekly",
    priority: 0.6,
  }));

  // Deliberately omits any admin routes or secret portal slug
  return [...staticRoutes, ...postUrls, ...pageUrls];
}
