import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/env";
import { getPublicSiteMetadata } from "@/lib/admin/portal-config";
import type { ContentEntryRow } from "@/types/database";

export async function getPublishedCmsEntries(
  contentType?: string
): Promise<ContentEntryRow[]> {
  if (!isSupabaseConfigured()) return [];
  try {
    const admin = createSupabaseAdminClient();
    let q = admin
      .from("content_entries")
      .select("*")
      .is("deleted_at", null)
      .eq("is_hidden", false)
      .eq("status", "published")
      .order("sort_order", { ascending: true })
      .order("published_at", { ascending: false })
      .limit(100);
    if (contentType) q = q.eq("content_type", contentType);
    const { data, error } = await q;
    if (error || !data) return [];
    return data;
  } catch {
    return [];
  }
}

export async function getPublishedCmsBySlug(
  contentType: string,
  slug: string
): Promise<ContentEntryRow | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const admin = createSupabaseAdminClient();
    const { data, error } = await admin
      .from("content_entries")
      .select("*")
      .eq("content_type", contentType)
      .eq("slug", slug)
      .is("deleted_at", null)
      .eq("is_hidden", false)
      .eq("status", "published")
      .maybeSingle();
    if (error) return null;
    return data;
  } catch {
    return null;
  }
}

export async function getPublicPageBootstrap() {
  const [meta, sections, faqs, announcements, posts] = await Promise.all([
    getPublicSiteMetadata(),
    getPublishedCmsEntries("home_sections"),
    getPublishedCmsEntries("faqs"),
    getPublishedCmsEntries("announcements"),
    getPublishedCmsEntries("blog_posts"),
  ]);
  return { meta, sections, faqs, announcements, posts };
}
