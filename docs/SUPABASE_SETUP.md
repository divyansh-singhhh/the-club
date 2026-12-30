# Supabase Setup Guide — The Club

Run these steps against your **personal/dev Supabase project** (never reset or mutate an upstream production database).

## 1. Environment Variables

Copy `.env.example` to `.env.local` and fill in values from **Supabase Dashboard → Project Settings → API**:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`)
- `SUPABASE_SERVICE_ROLE_KEY` (server-only — never prefix with `NEXT_PUBLIC_`)

## 2. Apply Migrations (in order)

Using Supabase CLI:

```bash
supabase link --project-ref <YOUR_PROJECT_REF>
supabase db push
```

Or manually via **Supabase Dashboard → SQL Editor**, run each file in order:

1. `supabase/migrations/001_init.sql` *(skip tables/policies that already exist — it is idempotent)*
2. `supabase/migrations/002_baseline_and_security.sql` *(creates missing baseline tables safely, fixes RLS privilege escalation, adds atomic invite & 15-member cap)*
3. `supabase/migrations/003_messaging_system.sql` *(creates DMs/groups, messages, reactions, read receipts, presence, Realtime publication, and private channel RLS)*
4. `supabase/migrations/004_media_and_storage.sql` *(creates `message_attachments`, gallery/avatar storage columns, private Storage buckets, and `storage.objects` RLS)*

## 3. Verify Realtime Settings

In **Supabase Dashboard → Database → Publications → `supabase_realtime`**:
Ensure the following tables are enabled for replication (migration `003` attempts this automatically):

- `public.messages`
- `public.message_reactions`
- `public.conversation_members`
- `public.conversations`
- `public.shouts`
- `public.user_presence`

In **Supabase Dashboard → Realtime → Settings**:
- Enable **Private channels / RLS Authorization** so Broadcast typing indicators (`chat:<conversationId>`) and Presence (`club:presence`) honor `realtime.messages` policies.

## 4. Verify Private Storage Buckets

In **Supabase Dashboard → Storage**:
Confirm these 4 buckets exist and are all **Private (not public)**:

- `chat-media` (images: JPEG, PNG, WebP, GIF — 10 MB)
- `chat-audio` (audio: MP3, M4A, WAV, OGG, WebM — 15 MB)
- `avatars` (images — 5 MB)
- `gallery-media` (images — 10 MB)

## 5. Bootstrap Your First Admin User

1. Sign up via `/login` using an invite inserted manually in SQL Editor:
   ```sql
   insert into public.invites (code) values ('CLUB-BOOTSTRAP-1');
   ```
2. Promote your profile to approved admin in SQL Editor:
   ```sql
   update public.profiles
   set role = 'admin', status = 'approved', approved_at = now()
   where email = 'you@example.com';
   ```
3. Future members join strictly through `/join/<code>` invites generated from `/admin` and remain `pending` until approved (capped at 15 approved members).
