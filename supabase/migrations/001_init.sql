-- 1. Extensions
create extension if not exists "pgcrypto";

-- 2. Enums
do $$ begin
  create type public.member_role as enum ('admin', 'member');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.member_status as enum ('pending', 'approved', 'rejected', 'banned');
exception when duplicate_object then null;
end $$;

-- 3. Tables
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  username text unique not null,
  display_name text not null,
  role public.member_role not null default 'member',
  status public.member_status not null default 'pending',
  bio text default '',
  avatar_url text,
  approved_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  code text unique not null default encode(gen_random_bytes(8), 'hex'),
  created_by uuid references public.profiles(id) on delete set null,
  used_by uuid references public.profiles(id) on delete set null,
  used_at timestamptz,
  expires_at timestamptz default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);

create table if not exists public.shouts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 280),
  created_at timestamptz not null default now()
);

create table if not exists public.update_logs (
  id uuid primary key default gen_random_uuid(),
  entry text not null,
  created_at timestamptz not null default now()
);

-- 4. Enable RLS
alter table public.profiles enable row level security;
alter table public.invites enable row level security;
alter table public.shouts enable row level security;
alter table public.update_logs enable row level security;

-- 5. Helper functions
create or replace function public.is_approved()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status = 'approved'
  );
$$;

create or replace function public.is_admin()
returns boolean language sql security definer stable as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin' and status = 'approved'
  );
$$;

-- 6. RLS Policies
drop policy if exists "profiles_select" on public.profiles;
create policy "profiles_select" on public.profiles
  for select using (auth.uid() = id or public.is_approved() or public.is_admin());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "profiles_admin_all" on public.profiles;
create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin());

drop policy if exists "invites_admin_all" on public.invites;
create policy "invites_admin_all" on public.invites
  for all using (public.is_admin());

drop policy if exists "shouts_select_approved" on public.shouts;
create policy "shouts_select_approved" on public.shouts
  for select using (public.is_approved());

drop policy if exists "shouts_insert_approved" on public.shouts;
create policy "shouts_insert_approved" on public.shouts
  for insert with check (public.is_approved() and auth.uid() = author_id);

drop policy if exists "updates_select_approved" on public.update_logs;
create policy "updates_select_approved" on public.update_logs
  for select using (public.is_approved());

drop policy if exists "updates_admin_all" on public.update_logs;
create policy "updates_admin_all" on public.update_logs
  for all using (public.is_admin());
