-- 002_baseline_and_security.sql
-- Reconciles tables referenced by the app but missing from 001_init.sql,
-- hardens RLS policies, prevents profile privilege escalation, enforces
-- the 15-member cap atomically, and adds atomic invite redemption.

create extension if not exists "pgcrypto";

-- =========================================================================
-- 1. Baseline tables missing from 001_init.sql (idempotent, non-destructive)
-- =========================================================================

create table if not exists public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  content text not null check (char_length(content) between 1 and 1000),
  created_at timestamptz not null default now()
);

create table if not exists public.plans (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 140),
  details text default '',
  event_date text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.media_items (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  category text not null default 'music' check (category in ('music', 'book', 'film/tv', 'game')),
  note text default '',
  created_at timestamptz not null default now()
);

create table if not exists public.guestbook_entries (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 500),
  created_at timestamptz not null default now()
);

create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  image_url text,
  caption text default '',
  created_at timestamptz not null default now()
);

-- Non-destructive additive columns for existing tables
alter table public.profiles
  add column if not exists avatar_path text,
  add column if not exists updated_at timestamptz not null default now();

alter table public.media_items
  add column if not exists music_url text,
  add column if not exists music_meta jsonb;

alter table public.gallery_items
  alter column image_url drop not null;

alter table public.gallery_items
  add column if not exists storage_path text,
  add column if not exists mime_type text,
  add column if not exists size_bytes bigint,
  add column if not exists width integer,
  add column if not exists height integer;

-- =========================================================================
-- 2. Harden helper functions with explicit search_path
-- =========================================================================

create or replace function public.is_approved()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'approved'
  );
$$;

create or replace function public.is_admin()
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'approved'
  );
$$;

-- =========================================================================
-- 3. Prevent profile privilege escalation & enforce 15-member cap atomically
-- =========================================================================

create or replace function public.enforce_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  jwt_role text := coalesce(current_setting('request.jwt.claim.role', true), '');
  is_privileged boolean := (
    jwt_role = 'service_role'
    or current_user in ('postgres', 'supabase_admin')
    or public.is_admin()
  );
begin
  if not is_privileged then
    if new.id is distinct from old.id
      or new.role is distinct from old.role
      or new.status is distinct from old.status
      or new.approved_at is distinct from old.approved_at
      or new.email is distinct from old.email
      or new.username is distinct from old.username
      or new.created_at is distinct from old.created_at
    then
      raise exception 'Not authorized to modify protected profile fields'
        using errcode = '42501';
    end if;
  end if;

  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_enforce_profile_privileges on public.profiles;
create trigger trg_enforce_profile_privileges
  before update on public.profiles
  for each row execute function public.enforce_profile_privileges();

create or replace function public.enforce_member_cap()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  approved_count integer;
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    -- Serialize concurrent approvals inside the transaction
    perform pg_advisory_xact_lock(hashtext('the_club_member_cap'));

    select count(*) into approved_count
    from public.profiles
    where status = 'approved' and id <> new.id;

    if approved_count >= 15 then
      raise exception 'Member limit (15) reached'
        using errcode = 'P0001';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_enforce_member_cap on public.profiles;
create trigger trg_enforce_member_cap
  before insert or update of status on public.profiles
  for each row execute function public.enforce_member_cap();

-- =========================================================================
-- 4. Atomic invite redemption RPC (service_role only)
-- =========================================================================

create or replace function public.redeem_invite_atomic(
  p_code text,
  p_user_id uuid
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite public.invites%rowtype;
begin
  select * into v_invite
  from public.invites
  where code = p_code
  for update;

  if not found then
    raise exception 'Invalid invite code' using errcode = 'P0002';
  end if;

  if v_invite.used_at is not null then
    raise exception 'Invite code has already been used' using errcode = 'P0001';
  end if;

  if v_invite.expires_at is not null and v_invite.expires_at < now() then
    raise exception 'Invite code has expired' using errcode = 'P0001';
  end if;

  update public.invites
  set used_by = p_user_id, used_at = now()
  where id = v_invite.id;

  return v_invite.id;
end;
$$;

revoke all on function public.redeem_invite_atomic(text, uuid) from public, anon, authenticated;
grant execute on function public.redeem_invite_atomic(text, uuid) to service_role;

-- =========================================================================
-- 5. Enable RLS & harden policies across all baseline tables
-- =========================================================================

alter table public.posts enable row level security;
alter table public.plans enable row level security;
alter table public.media_items enable row level security;
alter table public.guestbook_entries enable row level security;
alter table public.gallery_items enable row level security;

-- profiles policies
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (auth.uid() = id or public.is_approved() or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id and public.is_approved())
  with check (auth.uid() = id and public.is_approved());

drop policy if exists "profiles_admin_all" on public.profiles;
create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin())
  with check (public.is_admin());

-- Column-level protection: hide email from anon/authenticated table reads
-- (App fetches the logged-in user's own email from auth.getUser(); /admin uses service_role.)
revoke select on public.profiles from anon, authenticated;
grant select (
  id, username, display_name, role, status, bio, avatar_url, avatar_path, approved_at, created_at, updated_at
) on public.profiles to authenticated;

revoke update on public.profiles from anon, authenticated;
grant update (display_name, bio, avatar_url, avatar_path) on public.profiles to authenticated;

-- Safe view for club directory discovery
create or replace view public.member_directory
with (security_invoker = true)
as
select
  id, username, display_name, role, status, bio, avatar_url, avatar_path, approved_at, created_at
from public.profiles
where status = 'approved';

grant select on public.member_directory to authenticated;

-- invites policies (admin only)
drop policy if exists "invites_admin_all" on public.invites;
create policy "invites_admin_all" on public.invites
  for all using (public.is_admin())
  with check (public.is_admin());

-- shouts policies
drop policy if exists "shouts_select_approved" on public.shouts;
create policy "shouts_select_approved" on public.shouts
  for select using (public.is_approved());

drop policy if exists "shouts_insert_approved" on public.shouts;
create policy "shouts_insert_approved" on public.shouts
  for insert with check (public.is_approved() and auth.uid() = author_id);

drop policy if exists "shouts_delete_own_or_admin" on public.shouts;
create policy "shouts_delete_own_or_admin" on public.shouts
  for delete using (public.is_approved() and (auth.uid() = author_id or public.is_admin()));

-- posts policies
drop policy if exists "posts_select_approved" on public.posts;
create policy "posts_select_approved" on public.posts
  for select using (public.is_approved());

drop policy if exists "posts_insert_approved" on public.posts;
create policy "posts_insert_approved" on public.posts
  for insert with check (public.is_approved() and auth.uid() = author_id);

drop policy if exists "posts_update_own" on public.posts;
create policy "posts_update_own" on public.posts
  for update using (public.is_approved() and auth.uid() = author_id)
  with check (public.is_approved() and auth.uid() = author_id);

drop policy if exists "posts_delete_own_or_admin" on public.posts;
create policy "posts_delete_own_or_admin" on public.posts
  for delete using (public.is_approved() and (auth.uid() = author_id or public.is_admin()));

-- plans policies
drop policy if exists "plans_select_approved" on public.plans;
create policy "plans_select_approved" on public.plans
  for select using (public.is_approved());

drop policy if exists "plans_insert_approved" on public.plans;
create policy "plans_insert_approved" on public.plans
  for insert with check (public.is_approved() and auth.uid() = author_id);

drop policy if exists "plans_delete_own_or_admin" on public.plans;
create policy "plans_delete_own_or_admin" on public.plans
  for delete using (public.is_approved() and (auth.uid() = author_id or public.is_admin()));

-- media_items policies
drop policy if exists "media_select_approved" on public.media_items;
create policy "media_select_approved" on public.media_items
  for select using (public.is_approved());

drop policy if exists "media_insert_approved" on public.media_items;
create policy "media_insert_approved" on public.media_items
  for insert with check (public.is_approved() and auth.uid() = author_id);

drop policy if exists "media_delete_own_or_admin" on public.media_items;
create policy "media_delete_own_or_admin" on public.media_items
  for delete using (public.is_approved() and (auth.uid() = author_id or public.is_admin()));

-- guestbook_entries policies
drop policy if exists "guestbook_select_approved" on public.guestbook_entries;
create policy "guestbook_select_approved" on public.guestbook_entries
  for select using (public.is_approved());

drop policy if exists "guestbook_insert_approved" on public.guestbook_entries;
create policy "guestbook_insert_approved" on public.guestbook_entries
  for insert with check (public.is_approved() and auth.uid() = author_id);

drop policy if exists "guestbook_delete_own_or_admin" on public.guestbook_entries;
create policy "guestbook_delete_own_or_admin" on public.guestbook_entries
  for delete using (public.is_approved() and (auth.uid() = author_id or public.is_admin()));

-- gallery_items policies
drop policy if exists "gallery_select_approved" on public.gallery_items;
create policy "gallery_select_approved" on public.gallery_items
  for select using (public.is_approved());

drop policy if exists "gallery_insert_approved" on public.gallery_items;
create policy "gallery_insert_approved" on public.gallery_items
  for insert with check (public.is_approved() and auth.uid() = author_id);

drop policy if exists "gallery_delete_own_or_admin" on public.gallery_items;
create policy "gallery_delete_own_or_admin" on public.gallery_items
  for delete using (public.is_approved() and (auth.uid() = author_id or public.is_admin()));

-- =========================================================================
-- 6. Performance indexes
-- =========================================================================

create index if not exists idx_shouts_created_at on public.shouts (created_at desc);
create index if not exists idx_posts_created_at on public.posts (created_at desc);
create index if not exists idx_posts_author on public.posts (author_id, created_at desc);
create index if not exists idx_plans_created_at on public.plans (created_at desc);
create index if not exists idx_media_items_created_at on public.media_items (created_at desc);
create index if not exists idx_media_items_author on public.media_items (author_id, created_at desc);
create index if not exists idx_guestbook_created_at on public.guestbook_entries (created_at desc);
create index if not exists idx_gallery_created_at on public.gallery_items (created_at desc);
create index if not exists idx_gallery_author on public.gallery_items (author_id, created_at desc);
create index if not exists idx_profiles_status on public.profiles (status);
create index if not exists idx_invites_created_at on public.invites (created_at desc);
