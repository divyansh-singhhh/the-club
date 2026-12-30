-- 004_media_and_storage.sql
-- Attachment metadata table (no binaries stored in Postgres),
-- private Supabase Storage buckets, and strict storage.objects RLS.

-- =========================================================================
-- 1. Message attachments metadata table
-- =========================================================================

create table if not exists public.message_attachments (
  id uuid primary key default gen_random_uuid(),
  message_id uuid not null references public.messages(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  uploader_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('image', 'audio')),
  bucket text not null check (bucket in ('chat-media', 'chat-audio')),
  storage_path text not null unique,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 20971520),
  width integer check (width is null or width > 0),
  height integer check (height is null or height > 0),
  duration_ms integer check (duration_ms is null or duration_ms >= 0),
  file_name text not null check (char_length(file_name) between 1 and 180),
  created_at timestamptz not null default now()
);

create index if not exists idx_message_attachments_msg
  on public.message_attachments (message_id);

create index if not exists idx_message_attachments_conv_kind
  on public.message_attachments (conversation_id, kind, created_at desc);

alter table public.message_attachments enable row level security;

drop policy if exists "attachments_select_member" on public.message_attachments;
create policy "attachments_select_member" on public.message_attachments
  for select using (public.is_conversation_member(conversation_id));

drop policy if exists "attachments_insert_member" on public.message_attachments;
create policy "attachments_insert_member" on public.message_attachments
  for insert with check (
    public.is_conversation_member(conversation_id)
    and uploader_id = auth.uid()
  );

drop policy if exists "attachments_delete_own_or_admin" on public.message_attachments;
create policy "attachments_delete_own_or_admin" on public.message_attachments
  for delete using (
    public.is_conversation_member(conversation_id)
    and (uploader_id = auth.uid() or public.is_admin())
  );

-- =========================================================================
-- 2. Private Supabase Storage buckets (public = false always)
-- =========================================================================

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'buckets') then
    insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
    values
      (
        'chat-media',
        'chat-media',
        false,
        10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
      ),
      (
        'chat-audio',
        'chat-audio',
        false,
        15728640,
        array['audio/mpeg', 'audio/mp4', 'audio/wav', 'audio/ogg', 'audio/webm', 'audio/x-m4a']
      ),
      (
        'avatars',
        'avatars',
        false,
        5242880,
        array['image/jpeg', 'image/png', 'image/webp']
      ),
      (
        'gallery-media',
        'gallery-media',
        false,
        10485760,
        array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
      )
    on conflict (id) do update set
      public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
  end if;
exception
  when insufficient_privilege then null;
end $$;

-- =========================================================================
-- 3. Strict storage.objects RLS policies
-- Path conventions:
--   chat-media / chat-audio: <conversation_id>/<uploader_id>/<uuid>.<ext>
--   avatars:                 <user_id>/<uuid>.<ext>
--   gallery-media:           <user_id>/<uuid>.<ext>
-- =========================================================================

do $$
begin
  if exists (select 1 from information_schema.tables where table_schema = 'storage' and table_name = 'objects') then
    -- chat-media & chat-audio SELECT
    execute 'drop policy if exists "club_chat_objects_select" on storage.objects';
    execute $pol$
      create policy "club_chat_objects_select" on storage.objects
        for select to authenticated
        using (
          bucket_id in ('chat-media', 'chat-audio')
          and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          and public.is_conversation_member(split_part(name, '/', 1)::uuid)
        );
    $pol$;

    -- chat-media & chat-audio INSERT
    execute 'drop policy if exists "club_chat_objects_insert" on storage.objects';
    execute $pol$
      create policy "club_chat_objects_insert" on storage.objects
        for insert to authenticated
        with check (
          bucket_id in ('chat-media', 'chat-audio')
          and split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
          and public.is_conversation_member(split_part(name, '/', 1)::uuid)
          and split_part(name, '/', 2) = auth.uid()::text
        );
    $pol$;

    -- chat-media & chat-audio DELETE
    execute 'drop policy if exists "club_chat_objects_delete" on storage.objects';
    execute $pol$
      create policy "club_chat_objects_delete" on storage.objects
        for delete to authenticated
        using (
          bucket_id in ('chat-media', 'chat-audio')
          and (
            (
              split_part(name, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
              and public.is_conversation_member(split_part(name, '/', 1)::uuid)
              and split_part(name, '/', 2) = auth.uid()::text
            )
            or public.is_admin()
          )
        );
    $pol$;

    -- avatars & gallery-media SELECT (approved club members only)
    execute 'drop policy if exists "club_shared_media_select" on storage.objects';
    execute $pol$
      create policy "club_shared_media_select" on storage.objects
        for select to authenticated
        using (
          bucket_id in ('avatars', 'gallery-media')
          and public.is_approved()
        );
    $pol$;

    -- avatars & gallery-media INSERT (own folder only)
    execute 'drop policy if exists "club_shared_media_insert" on storage.objects';
    execute $pol$
      create policy "club_shared_media_insert" on storage.objects
        for insert to authenticated
        with check (
          bucket_id in ('avatars', 'gallery-media')
          and public.is_approved()
          and split_part(name, '/', 1) = auth.uid()::text
        );
    $pol$;

    -- avatars & gallery-media UPDATE/DELETE (own folder or admin)
    execute 'drop policy if exists "club_shared_media_update" on storage.objects';
    execute $pol$
      create policy "club_shared_media_update" on storage.objects
        for update to authenticated
        using (
          bucket_id in ('avatars', 'gallery-media')
          and public.is_approved()
          and split_part(name, '/', 1) = auth.uid()::text
        );
    $pol$;

    execute 'drop policy if exists "club_shared_media_delete" on storage.objects';
    execute $pol$
      create policy "club_shared_media_delete" on storage.objects
        for delete to authenticated
        using (
          bucket_id in ('avatars', 'gallery-media')
          and (
            (public.is_approved() and split_part(name, '/', 1) = auth.uid()::text)
            or public.is_admin()
          )
        );
    $pol$;
  end if;
exception
  when insufficient_privilege then null;
end $$;
