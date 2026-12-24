import type { MetadataRoute } from "next";
import { getPublicEnv } from "@/lib/env";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const siteUrl = getPublicEnv().siteUrl.replace(/\/$/, "");
  const meta = await getPublicSiteMetadata();

  if (!meta.seoDefaults.enableRobots || !meta.seoDefaults.allowIndexing) {
    return {
      rules: [{ userAgent: "*", disallow: "/" }],
    };
  }

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/pricing",
          "/blog",
          "/faq",
          "/contact",
          "/docs",
          "/privacy",
          "/terms",
          "/cookies",
          "/refund-policy",
          "/acceptable-use",
          "/security",
          "/support",
          "/status",
          "/p/",
        ],
        // Never leak configured secret admin slug in public robots.txt
        disallow: ["/admin", "/api/", "/dashboard", "/settings"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
