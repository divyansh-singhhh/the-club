-- 003_messaging_system.sql
-- Private real-time messaging (1:1 DMs & private group chats up to 15 members),
-- reactions, monotonic read receipts, presence/last-seen, Realtime publication,
-- and private Broadcast/Presence authorization policies.

-- =========================================================================
-- 1. Tables
-- =========================================================================

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null check (type in ('dm', 'group')),
  title text check (title is null or char_length(title) between 1 and 80),
  avatar_path text,
  created_by uuid references public.profiles(id) on delete set null,
  dm_pair_key text unique,
  last_message_id uuid,
  last_message_at timestamptz,
  last_message_preview text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint dm_requires_pair_key check (
    (type = 'dm' and dm_pair_key is not null) or (type = 'group' and dm_pair_key is null)
  )
);

create table if not exists public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  last_read_at timestamptz not null default to_timestamp(0),
  last_read_message_id uuid,
  is_pinned boolean not null default false,
  is_muted boolean not null default false,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text check (body is null or char_length(body) <= 4000),
  kind text not null default 'text' check (kind in ('text', 'media', 'music', 'audio', 'system')),
  reply_to_id uuid references public.messages(id) on delete set null,
  music_meta jsonb,
  client_nonce text check (client_nonce is null or char_length(client_nonce) between 8 and 80),
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_messages_sender_nonce
  on public.messages (sender_id, client_nonce)
  where client_nonce is not null;

create table if not exists public.message_reactions (
  message_id uuid not null references public.messages(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  emoji text not null check (char_length(emoji) between 1 and 16),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id, emoji)
);

create table if not exists public.user_presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now(),
  status_note text check (status_note is null or char_length(status_note) <= 80),
  updated_at timestamptz not null default now()
);

-- =========================================================================
-- 2. Indexes
-- =========================================================================

create index if not exists idx_conversations_last_message
  on public.conversations (last_message_at desc nulls last, created_at desc);

create index if not exists idx_conversation_members_user
  on public.conversation_members (user_id, is_pinned desc, conversation_id);

create index if not exists idx_messages_conv_created
  on public.messages (conversation_id, created_at desc, id desc);

create index if not exists idx_messages_sender
  on public.messages (sender_id, created_at desc);

create index if not exists idx_messages_reply_to
  on public.messages (reply_to_id)
  where reply_to_id is not null;

create index if not exists idx_messages_kind_music
  on public.messages (conversation_id, created_at desc)
  where kind = 'music' and deleted_at is null;

create index if not exists idx_message_reactions_msg
  on public.message_reactions (message_id);

-- =========================================================================
-- 3. Membership Helper (SECURITY DEFINER, safe search_path)
-- =========================================================================

create or replace function public.is_conversation_member(p_conversation_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_approved() and exists (
    select 1 from public.conversation_members
    where conversation_id = p_conversation_id
      and user_id = auth.uid()
  );
$$;

create or replace function public.is_message_conversation_member(p_message_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
  select public.is_approved() and exists (
    select 1
    from public.messages m
    join public.conversation_members cm on cm.conversation_id = m.conversation_id
    where m.id = p_message_id
      and cm.user_id = auth.uid()
  );
$$;

-- =========================================================================
-- 4. Conversation summary trigger on message insert/update
-- =========================================================================

create or replace function public.handle_message_activity()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_preview text;
begin
  if tg_op = 'INSERT' then
    if new.deleted_at is not null then
      v_preview := 'Message deleted';
    elsif new.kind = 'media' then
      v_preview := coalesce(nullif(left(trim(coalesce(new.body, '')), 120), ''), 'Sent a photo');
    elsif new.kind = 'audio' then
      v_preview := coalesce(nullif(left(trim(coalesce(new.body, '')), 120), ''), 'Sent an audio clip');
    elsif new.kind = 'music' then
      v_preview := coalesce(nullif(left(trim(coalesce(new.music_meta->>'title', '')), 100), ''), 'Shared music');
    else
      v_preview := left(trim(coalesce(new.body, '')), 120);
    end if;

    update public.conversations
    set
      last_message_id = new.id,
      last_message_at = new.created_at,
      last_message_preview = v_preview,
      updated_at = now()
    where id = new.conversation_id;

    -- Advance sender's own read cursor to avoid self-unread
    update public.conversation_members
    set
      last_read_at = greatest(last_read_at, new.created_at),
      last_read_message_id = new.id
    where conversation_id = new.conversation_id
      and user_id = new.sender_id;

  elsif tg_op = 'UPDATE' then
    -- Keep preview updated if the latest message was edited or soft-deleted
    if new.deleted_at is distinct from old.deleted_at or new.body is distinct from old.body then
      if new.deleted_at is not null then
        v_preview := 'Message deleted';
      elsif new.kind = 'media' then
        v_preview := coalesce(nullif(left(trim(coalesce(new.body, '')), 120), ''), 'Sent a photo');
      elsif new.kind = 'audio' then
        v_preview := coalesce(nullif(left(trim(coalesce(new.body, '')), 120), ''), 'Sent an audio clip');
      elsif new.kind = 'music' then
        v_preview := coalesce(nullif(left(trim(coalesce(new.music_meta->>'title', '')), 100), ''), 'Shared music');
      else
        v_preview := left(trim(coalesce(new.body, '')), 120);
      end if;

      update public.conversations
      set last_message_preview = v_preview, updated_at = now()
      where id = new.conversation_id and last_message_id = new.id;
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists trg_handle_message_activity on public.messages;
create trigger trg_handle_message_activity
  after insert or update on public.messages
  for each row execute function public.handle_message_activity();

-- =========================================================================
-- 5. RPCs: atomic DM, group creation, monotonic read receipt, summaries
-- =========================================================================

create or replace function public.get_or_create_dm(p_other_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_pair_key text;
  v_conv_id uuid;
begin
  if v_me is null or not public.is_approved() then
    raise exception 'Approved membership required' using errcode = '42501';
  end if;

  if p_other_user_id is null or p_other_user_id = v_me then
    raise exception 'Invalid recipient' using errcode = '22023';
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_other_user_id and status = 'approved'
  ) then
    raise exception 'Recipient is not an approved member' using errcode = 'P0002';
  end if;

  v_pair_key := least(v_me::text, p_other_user_id::text) || ':' || greatest(v_me::text, p_other_user_id::text);

  insert into public.conversations (type, created_by, dm_pair_key)
  values ('dm', v_me, v_pair_key)
  on conflict (dm_pair_key) do nothing
  returning id into v_conv_id;

  if v_conv_id is null then
    select id into v_conv_id from public.conversations where dm_pair_key = v_pair_key;
  end if;

  insert into public.conversation_members (conversation_id, user_id, role)
  values
    (v_conv_id, v_me, 'member'),
    (v_conv_id, p_other_user_id, 'member')
  on conflict (conversation_id, user_id) do nothing;

  return v_conv_id;
end;
$$;

create or replace function public.create_group_conversation(
  p_title text,
  p_member_ids uuid[]
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_conv_id uuid;
  v_clean_title text := trim(coalesce(p_title, ''));
  v_unique_members uuid[];
begin
  if v_me is null or not public.is_approved() then
    raise exception 'Approved membership required' using errcode = '42501';
  end if;

  if char_length(v_clean_title) < 1 or char_length(v_clean_title) > 80 then
    raise exception 'Group title must be 1-80 characters' using errcode = '22023';
  end if;

  select array_agg(distinct uid)
  into v_unique_members
  from unnest(coalesce(p_member_ids, array[]::uuid[]) || array[v_me]) as uid
  where uid is not null;

  if array_length(v_unique_members, 1) < 2 then
    raise exception 'Choose at least one other member' using errcode = '22023';
  end if;

  if array_length(v_unique_members, 1) > 15 then
    raise exception 'Groups are limited to 15 club members' using errcode = '22023';
  end if;

  if (
    select count(*) from public.profiles
    where id = any(v_unique_members) and status = 'approved'
  ) <> array_length(v_unique_members, 1) then
    raise exception 'All group members must be approved club members' using errcode = '42501';
  end if;

  insert into public.conversations (type, title, created_by)
  values ('group', v_clean_title, v_me)
  returning id into v_conv_id;

  insert into public.conversation_members (conversation_id, user_id, role)
  select
    v_conv_id,
    uid,
    case when uid = v_me then 'owner' else 'member' end
  from unnest(v_unique_members) as uid;

  return v_conv_id;
end;
$$;

create or replace function public.mark_conversation_read(
  p_conversation_id uuid,
  p_message_id uuid default null
)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_target_time timestamptz;
  v_target_msg uuid := p_message_id;
  v_new_read timestamptz;
begin
  if not public.is_conversation_member(p_conversation_id) then
    raise exception 'Not a conversation member' using errcode = '42501';
  end if;

  if p_message_id is not null then
    select created_at into v_target_time
    from public.messages
    where id = p_message_id and conversation_id = p_conversation_id;
  end if;

  if v_target_time is null then
    select id, created_at into v_target_msg, v_target_time
    from public.messages
    where conversation_id = p_conversation_id
    order by created_at desc, id desc
    limit 1;
  end if;

  v_target_time := coalesce(v_target_time, now());

  update public.conversation_members
  set
    last_read_at = greatest(last_read_at, v_target_time),
    last_read_message_id = case
      when v_target_time >= last_read_at and v_target_msg is not null then v_target_msg
      else last_read_message_id
    end
  where conversation_id = p_conversation_id
    and user_id = v_me
  returning last_read_at into v_new_read;

  return v_new_read;
end;
$$;

create or replace function public.get_conversation_summaries()
returns table (
  id uuid,
  type text,
  title text,
  avatar_path text,
  last_message_id uuid,
  last_message_at timestamptz,
  last_message_preview text,
  created_at timestamptz,
  is_pinned boolean,
  is_muted boolean,
  last_read_at timestamptz,
  unread_count bigint,
  members jsonb
)
language sql
security definer
stable
set search_path = public
as $$
  select
    c.id,
    c.type,
    c.title,
    c.avatar_path,
    c.last_message_id,
    c.last_message_at,
    c.last_message_preview,
    c.created_at,
    me.is_pinned,
    me.is_muted,
    me.last_read_at,
    (
      select count(*)
      from public.messages m
      where m.conversation_id = c.id
        and m.sender_id <> auth.uid()
        and m.deleted_at is null
        and m.created_at > me.last_read_at
    ) as unread_count,
    (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'user_id', p.id,
            'username', p.username,
            'display_name', p.display_name,
            'role', cm.role,
            'avatar_path', p.avatar_path,
            'avatar_url', p.avatar_url,
            'last_read_at', cm.last_read_at,
            'last_seen_at', up.last_seen_at
          ) order by p.display_name asc
        ),
        '[]'::jsonb
      )
      from public.conversation_members cm
      join public.profiles p on p.id = cm.user_id
      left join public.user_presence up on up.user_id = p.id
      where cm.conversation_id = c.id
    ) as members
  from public.conversation_members me
  join public.conversations c on c.id = me.conversation_id
  where me.user_id = auth.uid()
    and public.is_approved()
  order by me.is_pinned desc, coalesce(c.last_message_at, c.created_at) desc;
$$;

grant execute on function public.get_or_create_dm(uuid) to authenticated;
grant execute on function public.create_group_conversation(text, uuid[]) to authenticated;
grant execute on function public.mark_conversation_read(uuid, uuid) to authenticated;
grant execute on function public.get_conversation_summaries() to authenticated;

-- =========================================================================
-- 6. RLS Policies
-- =========================================================================

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.message_reactions enable row level security;
alter table public.user_presence enable row level security;

drop policy if exists "conversations_select_member" on public.conversations;
create policy "conversations_select_member" on public.conversations
  for select using (public.is_conversation_member(id));

drop policy if exists "conversations_update_group_owner" on public.conversations;
create policy "conversations_update_group_owner" on public.conversations
  for update using (
    type = 'group' and public.is_approved() and (
      created_by = auth.uid()
      or exists (
        select 1 from public.conversation_members cm
        where cm.conversation_id = conversations.id
          and cm.user_id = auth.uid()
          and cm.role = 'owner'
      )
      or public.is_admin()
    )
  )
  with check (type = 'group');

drop policy if exists "conv_members_select_member" on public.conversation_members;
create policy "conv_members_select_member" on public.conversation_members
  for select using (public.is_conversation_member(conversation_id));

drop policy if exists "conv_members_update_own" on public.conversation_members;
create policy "conv_members_update_own" on public.conversation_members
  for update using (public.is_approved() and user_id = auth.uid())
  with check (public.is_approved() and user_id = auth.uid());

-- Restrict direct member updates to preferences only (read cursor goes via RPC)
revoke update on public.conversation_members from authenticated;
grant update (is_pinned, is_muted) on public.conversation_members to authenticated;

drop policy if exists "messages_select_member" on public.messages;
create policy "messages_select_member" on public.messages
  for select using (public.is_conversation_member(conversation_id));

drop policy if exists "messages_insert_member" on public.messages;
create policy "messages_insert_member" on public.messages
  for insert with check (
    public.is_conversation_member(conversation_id)
    and sender_id = auth.uid()
  );

drop policy if exists "messages_update_own" on public.messages;
create policy "messages_update_own" on public.messages
  for update using (
    public.is_conversation_member(conversation_id)
    and sender_id = auth.uid()
  )
  with check (
    public.is_conversation_member(conversation_id)
    and sender_id = auth.uid()
  );

drop policy if exists "reactions_select_member" on public.message_reactions;
create policy "reactions_select_member" on public.message_reactions
  for select using (public.is_message_conversation_member(message_id));

drop policy if exists "reactions_insert_member" on public.message_reactions;
create policy "reactions_insert_member" on public.message_reactions
  for insert with check (
    public.is_message_conversation_member(message_id)
    and user_id = auth.uid()
  );

drop policy if exists "reactions_delete_own" on public.message_reactions;
create policy "reactions_delete_own" on public.message_reactions
  for delete using (
    public.is_message_conversation_member(message_id)
    and user_id = auth.uid()
  );

drop policy if exists "presence_select_approved" on public.user_presence;
create policy "presence_select_approved" on public.user_presence
  for select using (public.is_approved());

drop policy if exists "presence_upsert_own" on public.user_presence;
create policy "presence_upsert_own" on public.user_presence
  for insert with check (public.is_approved() and user_id = auth.uid());

drop policy if exists "presence_update_own" on public.user_presence;
create policy "presence_update_own" on public.user_presence
  for update using (public.is_approved() and user_id = auth.uid())
  with check (public.is_approved() and user_id = auth.uid());

-- =========================================================================
-- 7. Realtime publication (idempotent)
-- =========================================================================

do $$
declare
  tbl text;
  tables text[] := array[
    'messages',
    'message_reactions',
    'conversation_members',
    'conversations',
    'shouts',
    'user_presence'
  ];
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach tbl in array tables loop
      begin
        execute format('alter publication supabase_realtime add table public.%I', tbl);
      exception
        when duplicate_object then null;
        when insufficient_privilege then null;
      end;
    end loop;
  end if;
end $$;

-- =========================================================================
-- 8. Private Realtime Broadcast & Presence authorization (realtime.messages)
-- =========================================================================

do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'realtime' and table_name = 'messages'
  ) then
    execute 'drop policy if exists "club_chat_broadcast_select" on realtime.messages';
    execute $pol$
      create policy "club_chat_broadcast_select" on realtime.messages
        for select to authenticated
        using (
          (
            extension = 'broadcast'
            and realtime.topic() ~ '^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            and public.is_conversation_member(substring(realtime.topic() from 6)::uuid)
          )
          or (
            extension = 'presence'
            and realtime.topic() = 'club:presence'
            and public.is_approved()
          )
        );
    $pol$;

    execute 'drop policy if exists "club_chat_broadcast_insert" on realtime.messages';
    execute $pol$
      create policy "club_chat_broadcast_insert" on realtime.messages
        for insert to authenticated
        with check (
          (
            extension = 'broadcast'
            and realtime.topic() ~ '^chat:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
            and public.is_conversation_member(substring(realtime.topic() from 6)::uuid)
          )
          or (
            extension = 'presence'
            and realtime.topic() = 'club:presence'
            and public.is_approved()
          )
        );
    $pol$;
  end if;
exception
  when insufficient_privilege then null;
  when undefined_function then null;
end $$;
