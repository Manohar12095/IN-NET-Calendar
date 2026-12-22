-- ============================================================================
-- IN NET Calendar — Migration 0011: Supabase Storage Buckets & Policies
-- Buckets:
--   1. public-media        (CMS images, branding logos, social images)
--   2. private-attachments (User task/event attachments; owner-scoped signed URLs)
--   3. system-backups      (Superadmin system backup snapshots; service_role only)
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit)
values
  ('public-media', 'public-media', true, 10485760),
  ('private-attachments', 'private-attachments', false, 10485760),
  ('system-backups', 'system-backups', false, 52428800)
on conflict (id) do nothing;

-- Public read for CMS/branding media
drop policy if exists "public_media_read" on storage.objects;
create policy "public_media_read" on storage.objects
  for select using (bucket_id = 'public-media');

-- Owner-scoped access for private user attachments (stored under <user_id>/...)
drop policy if exists "private_attachments_own_select" on storage.objects;
create policy "private_attachments_own_select" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'private-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "private_attachments_own_insert" on storage.objects;
create policy "private_attachments_own_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'private-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "private_attachments_own_delete" on storage.objects;
create policy "private_attachments_own_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'private-attachments'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
