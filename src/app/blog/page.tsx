import Link from "next/link";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import { getPublishedCmsEntries } from "@/lib/cms/public";
import { PublicSiteHeader } from "@/components/public/PublicSiteHeader";
import { PublicSiteFooter } from "@/components/public/PublicSiteFooter";

export const dynamic = "force-dynamic";

export default async function BlogIndexPage() {
  const [meta, posts] = await Promise.all([
    getPublicSiteMetadata(),
    getPublishedCmsEntries("blog_posts"),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <PublicSiteHeader appName={meta.businessDetails.appName} />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 sm:px-6 py-12 space-y-8">
        <div>
          <h1 className="text-3xl font-bold">Calendar Intelligence Blog & Guides</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Regional festival guides, productivity workflows, and platform updates from {meta.businessDetails.companyName}.
          </p>
        </div>

        {posts.length === 0 ? (
          <div className="rounded-xl border border-border bg-card p-8 text-center text-sm text-muted-foreground">
            No blog posts published yet. Articles created and published in Admin CMS appear here automatically.
          </div>
        ) : (
          <div className="grid gap-5">
            {posts.map((p) => {
              const data = (p.data ?? {}) as Record<string, string>;
              return (
                <Link
                  key={p.id}
                  href={`/blog/${p.slug}`}
                  className="block rounded-xl border border-border bg-card p-6 hover:border-primary/50 transition"
                >
                  <h2 className="text-lg font-semibold">{p.title}</h2>
                  {data.summary ? (
                    <p className="text-sm text-muted-foreground mt-1.5">{data.summary}</p>
                  ) : null}
                  <p className="text-xs text-primary mt-3">Read article →</p>
                </Link>
              );
            })}
          </div>
        )}
      </main>
      <PublicSiteFooter
        appName={meta.businessDetails.appName}
        companyName={meta.businessDetails.companyName}
        cookieConsentEnabled={meta.privacyCookies.cookieConsentEnabled}
      />
    </div>
  );
}
