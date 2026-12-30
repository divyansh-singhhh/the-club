# the-club

An invite-only, 15-member max private social and real-time messaging platform built on **Next.js 16**, **React 19**, **TypeScript**, **Tailwind CSS 4**, and **Supabase**.

This repository preserves the original retro parchment / stationery-window identity (`#e8e1d3`, `#fbf8f1`, `#d6cec0`, `#5c0d0d` deep-red ink, gothic display headings, terminal shoutbox, and `XX / 15 MEMBERS` gatehouse counter) while upgrading the app with real-time messaging, private media sharing, music cards, and hardened security.

## Features

- **Gatehouse Auth & Membership** — Invite-only redemption via `/join/<code>`, atomic invite claiming, DB-enforced 15-member cap, admin approvals/bans (`/admin`), and CSPRNG invite codes.
- **Real-Time Private Messaging (`/messages`)** — 1:1 DMs and private group chats (up to 15 members), live Postgres Changes sync, optimistic sends with retry/dedup, cursor pagination, pin/mute, in-chat search, reply quotes, emoji reactions, edit/soft-delete own, copy, date & unread separators, and read receipts.
- **Live Typing Indicators & Presence** — Ephemeral Supabase Realtime Broadcast typing indicators (zero keystroke DB writes) and multi-tab-safe online/offline presence with `last_seen_at` heartbeats.
- **Live Shoutbox (`/`)** — Real-time club terminal shoutbox with optimistic send and delete-own.
- **Private Image & Audio Sharing** — Private Supabase Storage buckets (`chat-media`, `chat-audio`, `avatars`, `gallery-media`), signed upload URLs with progress bars, client-side EXIF stripping (JPEG/PNG/WebP), drag-and-drop & clipboard paste, multi-image grids, full-screen lightbox viewer with zoom & download, inline audio player, and conversation media gallery drawer.
- **Music Sharing** — Official embed cards with lazy preview playback for **Spotify**, **YouTube Music / YouTube**, **Apple Music**, and **SoundCloud** inside both `/messages` and `/media`.
- **Member Shrines & Club Wall** — Complete `/members/[username]` shrine profiles, avatar uploads in `/settings`, private `/gallery` wall, `/plans`, `/guestbook`, and `/media`.

## Quick Start

1. Install dependencies:
   ```bash
   npm ci
   ```
2. Copy `.env.example` to `.env.local` and add your **personal/dev** Supabase keys (see [docs/SUPABASE_SETUP.md](docs/SUPABASE_SETUP.md)).
3. Apply migrations `001_init.sql` → `004_media_and_storage.sql` to your Supabase project.
4. Run locally:
   ```bash
   npm run dev
   ```

## Scripts

- `npm run dev` — Start Next.js dev server
- `npm run build` — Production build & route check
- `npm run lint` — ESLint
- `npx tsc --noEmit` — TypeScript check
- `node --test tests/*.test.ts` — Run unit tests (Node 24 native TS test runner)

## Security Model

See [docs/SECURITY_MODEL.md](docs/SECURITY_MODEL.md) for the exact security architecture. **Note:** The Club uses TLS in transit, encryption at rest, PostgreSQL Row Level Security (RLS), and private Storage buckets with short-lived signed URLs. It does **not** claim to be end-to-end encrypted (E2EE).
