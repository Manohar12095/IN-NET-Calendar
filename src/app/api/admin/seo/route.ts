import { z } from "zod";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import {
  recordAdminAuditLog,
  requireAdminApiAccess,
} from "@/lib/admin/auth";
import { getPortalConfig } from "@/lib/admin/portal-config";
import {
  noStoreJson,
  parseJsonBodyWithLimit,
} from "@/lib/security/request-guard";

interface SeoCheckItem {
  key: string;
  label: string;
  status: "pass" | "warn" | "fail";
  detail: string;
}

export async function GET(request: Request) {
  const gate = await requireAdminApiAccess({ request, permission: "seo.manage" });
  if (!gate.ok) return gate.response;

  const admin = createSupabaseAdminClient();
  const [runsRes, entriesRes, config] = await Promise.all([
    admin
      .from("seo_audit_runs")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("content_entries")
      .select("id, content_type, title, slug, status, seo, data, tamil_data")
      .is("deleted_at", null)
      .limit(300),
    getPortalConfig(),
  ]);

  const entries = entriesRes.data ?? [];
  const titleMap = new Map<string, number>();
  let missingMeta = 0;
  let missingFocusKeyword = 0;
  let missingImageAlt = 0;

  for (const e of entries) {
    const seo = (e.seo && typeof e.seo === "object" ? e.seo : {}) as Record<
      string,
      unknown
    >;
    const seoTitle = String(seo.seoTitle || e.title || "").trim();
    titleMap.set(seoTitle.toLowerCase(), (titleMap.get(seoTitle.toLowerCase()) ?? 0) + 1);
    const metaDesc = String(seo.metaDescription || "").trim();
    if (metaDesc.length < 40) missingMeta += 1;
    if (!String(seo.focusKeyword || "").trim()) missingFocusKeyword += 1;
    const data = (e.data && typeof e.data === "object" ? e.data : {}) as Record<
      string,
      unknown
    >;
    if (data.imageUrl && !String(data.imageAlt || "").trim()) {
      missingImageAlt += 1;
    }
  }

  const duplicateTitles = Array.from(titleMap.entries())
    .filter(([, c]) => c > 1)
    .map(([title, count]) => ({ title, count }));

  const globalChecklist: SeoCheckItem[] = [
    {
      key: "default_title",
      label: "Site-wide default SEO title length",
      status:
        config.seoDefaults.defaultTitle.length >= 25 &&
        config.seoDefaults.defaultTitle.length <= 70
          ? "pass"
          : "warn",
      detail: `${config.seoDefaults.defaultTitle.length} chars (recommended 30–65)`,
    },
    {
      key: "default_desc",
      label: "Default meta description configured",
      status: config.seoDefaults.defaultDescription.length >= 60 ? "pass" : "warn",
      detail: `${config.seoDefaults.defaultDescription.length} chars`,
    },
    {
      key: "sitemap",
      label: "Dynamic XML Sitemap enabled",
      status: config.seoDefaults.enableSitemap ? "pass" : "warn",
      detail: config.seoDefaults.enableSitemap
        ? "/sitemap.xml active (excludes secret admin portal)"
        : "Sitemap disabled in settings",
    },
    {
      key: "robots",
      label: "Robots.txt indexing rules",
      status: config.seoDefaults.enableRobots ? "pass" : "warn",
      detail: config.seoDefaults.allowIndexing
        ? "Public CMS pages indexable; /admin and /api disallowed"
        : "Indexing temporarily disabled globally",
    },
    {
      key: "duplicate_titles",
      label: "Duplicate CMS SEO titles",
      status: duplicateTitles.length === 0 ? "pass" : "warn",
      detail: `${duplicateTitles.length} duplicate title group(s) detected`,
    },
    {
      key: "meta_coverage",
      label: "CMS entries meta description coverage",
      status: missingMeta === 0 ? "pass" : missingMeta <= 3 ? "warn" : "fail",
      detail: `${entries.length - missingMeta}/${entries.length} entries have full meta descriptions`,
    },
    {
      key: "alt_text",
      label: "CMS image alt-text coverage",
      status: missingImageAlt === 0 ? "pass" : "warn",
      detail: `${missingImageAlt} image(s) missing alt text`,
    },
  ];

  const passPoints = globalChecklist.reduce(
    (sum, item) => sum + (item.status === "pass" ? 100 : item.status === "warn" ? 65 : 20),
    0
  );
  const overallScore = Math.round(passPoints / globalChecklist.length);

  return noStoreJson({
    overallScore,
    checklist: globalChecklist,
    duplicateTitles,
    missingFocusKeywordCount: missingFocusKeyword,
    recentRuns: runsRes.data ?? [],
  });
}

export async function POST(request: Request) {
  const gate = await requireAdminApiAccess({
    request,
    permission: "seo.manage",
    mutation: true,
    expectJsonBody: true,
  });
  if (!gate.ok) return gate.response;

  const bodyRes = await parseJsonBodyWithLimit(request, 8192);
  if (!bodyRes.ok) return bodyRes.response;

  const schema = z
    .object({
      target_path: z.string().trim().min(1).max(300).startsWith("/"),
    })
    .strict();

  const parsed = schema.safeParse(bodyRes.data);
  if (!parsed.success) {
    return noStoreJson({ error: "Enter a relative site path starting with '/'" }, { status: 400 });
  }

  const targetPath = parsed.data.target_path;
  const siteUrl = new URL(request.url).origin;
  const checks: SeoCheckItem[] = [];

  try {
    const pageRes = await fetch(`${siteUrl}${targetPath}`, {
      headers: { "x-innet-seo-audit": "1" },
      redirect: "manual",
    });
    const html = pageRes.status === 200 ? await pageRes.text() : "";
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const metaDescMatch =
      html.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']*)["']/i) ??
      html.match(/<meta[^>]+content=["']([^"']*)["'][^>]+name=["']description["']/i);
    const canonicalMatch = html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']*)["']/i);
    const ogTitleMatch = html.match(/property=["']og:title["']/i);
    const h1Count = (html.match(/<h1[\s>]/gi) ?? []).length;
    const imgTags = html.match(/<img\b[^>]*>/gi) ?? [];
    const missingAlts = imgTags.filter((tag) => !/\balt\s*=\s*["'][^"']+["']/i.test(tag)).length;
    const jsonLdCount = (html.match(/type=["']application\/ld\+json["']/gi) ?? []).length;

    checks.push(
      {
        key: "http_status",
        label: "HTTP reachability",
        status: pageRes.status === 200 ? "pass" : "warn",
        detail: `HTTP ${pageRes.status}`,
      },
      {
        key: "title",
        label: "Page <title> tag",
        status: titleMatch?.[1] && titleMatch[1].trim().length >= 15 ? "pass" : "fail",
        detail: titleMatch?.[1]?.trim() || "Missing <title>",
      },
      {
        key: "meta_description",
        label: "Meta description",
        status:
          metaDescMatch?.[1] && metaDescMatch[1].trim().length >= 50
            ? "pass"
            : "warn",
        detail: metaDescMatch?.[1]?.trim() || "Missing or short meta description",
      },
      {
        key: "h1",
        label: "Primary H1 heading",
        status: h1Count === 1 ? "pass" : h1Count > 1 ? "warn" : "fail",
        detail: `Found ${h1Count} <h1> tag(s)`,
      },
      {
        key: "canonical",
        label: "Canonical URL tag",
        status: canonicalMatch?.[1] ? "pass" : "warn",
        detail: canonicalMatch?.[1] ?? "No explicit canonical tag found",
      },
      {
        key: "open_graph",
        label: "Open Graph tags",
        status: ogTitleMatch ? "pass" : "warn",
        detail: ogTitleMatch ? "og:title present" : "Missing Open Graph tags",
      },
      {
        key: "images_alt",
        label: "Image alt attributes",
        status: missingAlts === 0 ? "pass" : "warn",
        detail: `${imgTags.length - missingAlts}/${imgTags.length} images have alt text`,
      },
      {
        key: "structured_data",
        label: "JSON-LD structured data",
        status: jsonLdCount > 0 ? "pass" : "warn",
        detail: `${jsonLdCount} JSON-LD block(s)`,
      }
    );
  } catch (err) {
    checks.push({
      key: "fetch",
      label: "Audit fetch",
      status: "fail",
      detail: err instanceof Error ? err.message : "Could not fetch path",
    });
  }

  const score = Math.round(
    checks.reduce(
      (sum, c) => sum + (c.status === "pass" ? 100 : c.status === "warn" ? 65 : 10),
      0
    ) / Math.max(checks.length, 1)
  );

  const admin = createSupabaseAdminClient();
  const { data: saved } = await admin
    .from("seo_audit_runs")
    .insert({
      target_path: targetPath,
      score,
      checks: checks as unknown as import("@/types/database").Json,
      run_by_admin_id: gate.admin.adminUserId,
    })
    .select("*")
    .single();

  await recordAdminAuditLog({
    adminUserId: gate.admin.adminUserId,
    adminLoginId: gate.admin.loginId,
    action: "seo.audit.run",
    module: "seo",
    targetId: saved?.id ?? null,
    after: { targetPath, score },
  });

  return noStoreJson({ run: saved, score, checks });
}
