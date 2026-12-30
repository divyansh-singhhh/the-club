# Security Model — The Club

This document states **The Club's actual security and privacy architecture** honestly and accurately.

## Encryption Reality (No E2EE Claim)

**The Club is NOT end-to-end encrypted (E2EE).**

What protects data today:
- **In transit:** HTTPS/TLS between browsers, the Next.js server, and Supabase (Postgres, Auth, Realtime, Storage).
- **At rest:** Managed Supabase database and object storage encryption at rest.
- **Access control:** PostgreSQL Row Level Security (RLS) on every application table, private Supabase Storage buckets, short-lived signed read/upload URLs, and server-side membership/role checks.

Who can technically read stored content:
- Database/project administrators with direct Supabase console or `SUPABASE_SERVICE_ROLE_KEY` access.
- Server code running with `service_role` only performs strictly audited admin/invite operations.

Do not advertise The Club as E2EE unless true client-side key exchange, encrypted payloads, and key verification are separately designed, implemented, and independently audited.

## Core Security Controls

1. **Invite-only, 15-member max, admin approval:**
   - Invite codes are generated with Node `crypto.randomBytes(6)` (48 bits CSPRNG) instead of `Math.random()`.
   - Invite redemption runs atomically via `public.redeem_invite_atomic()` (`FOR UPDATE` row lock), with auth user rollback if profile creation fails.
   - The 15-member cap is enforced atomically at the database level via trigger + `pg_advisory_xact_lock`.
2. **Privilege escalation protection:**
   - `profiles_update_own` requires `auth.uid() = id AND public.is_approved()`.
   - `enforce_profile_privileges()` trigger blocks non-admin/non-`service_role` updates to `role`, `status`, `approved_at`, `email`, or `id`.
   - `is_approved()`, `is_admin()`, and `is_conversation_member()` use `SET search_path = public`.
3. **PII minimization:**
   - Member directory queries project only non-email public-to-club fields (`id`, `username`, `display_name`, `role`, `bio`, `avatar_url`, `avatar_path`, `created_at`).
   - Direct `email` access is reserved for a user's own session and admin desk (`public.member_directory` view excludes `email`).
4. **Private messaging isolation:**
   - `conversations`, `conversation_members`, `messages`, `message_reactions`, and `message_attachments` require `public.is_conversation_member(conversation_id)`.
   - Users can only edit or soft-delete their own messages (`sender_id = auth.uid()`).
   - Typing indicators use ephemeral Realtime Broadcast on private channels (`chat:<conversationId>`) authorized via `realtime.messages` policies — keystrokes are never stored in Postgres.
5. **Private media & storage:**
   - All Storage buckets (`chat-media`, `chat-audio`, `avatars`, `gallery-media`) are **private** (`public = false`).
   - Direct browser uploads use server-issued signed upload URLs after membership, MIME type, and size validation.
   - Read access uses short-lived signed URLs (15 min TTL) issued by `/api/media/signed-url` only after server-side membership checks.
   - Image uploads strip EXIF metadata client-side via Canvas re-encoding for JPEG/PNG/WebP (preserving animated GIFs).
   - Never store raw binaries in Postgres message rows.
6. **External content safety:**
   - Gallery external image URLs allow `https:` only (rejecting `javascript:`, `data:`, and insecure schemes).
   - Music embeds use a strict hostname allowlist (`open.spotify.com`, `music.youtube.com`/`youtube.com`/`youtu.be`, `music.apple.com`, `soundcloud.com`) with sandboxed official iframes loaded lazily on click.
   - Server-side oEmbed fetches enforce strict host allowlists, timeouts, and response-size caps to prevent SSRF.
7. **Secrets:**
   - `src/lib/supabase/admin.ts` imports `'server-only'` to prevent accidental client bundling.
   - `.env.local` is gitignored and never committed.
