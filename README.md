# the-club

A private, invite-only social platform capped at **15 members**, built with a retro parchment/scrapbook aesthetic and 3D beveled UI elements.

> **Status:** Actively in development. Features, layouts, and realtime handlers are still being iterated on.

---

## Features

* **Invite-Only Gatekeeping:** Token-based signups (`/join/[token]`) with admin approval routing (`/pending` → `/admin`). Hard-capped at 15 approved members.
* **Activity Feed & Home Dashboard (`/`):** Member posts, update log, live member counter (`XX / 15`), and shared `ClubShell` navigation with mobile bottom bar.
* **Live Shoutbox:** Powered by Supabase Realtime (`postgres_changes`) for instant messaging without page refreshes *(currently tuning payload parsing and optimistic updates)*.
* **Core Sections:**
  * `/gallery` — Photo wall and media sharing
  * `/plans` — Group plans and polls
  * `/media` — Music and recommendation shelf
  * `/members` & `/members/[username]` — Member directory and profiles
  * `/guestbook` — Retro guestbook entries
  * `/settings` — Personal profile settings
  * `/admin` — Invite generation and member status approval/rejection

---

## Tech Stack

* **Framework:** Next.js 16 (App Router, Turbopack, TypeScript)
* **Styling:** Tailwind CSS (custom retro parchment windows, beveled buttons, dark-widget panels, deep red text palette)
* **Backend & Database:** Supabase (PostgreSQL, Row-Level Security, Auth, Realtime, Storage)
* **Hosting:** Vercel

---

## Database Schema

Configured in Supabase PostgreSQL with explicit `GRANT` privileges, RLS policies, and Realtime enabled on `shouts`:

* `profiles` — Member identities, roles, and approval status
* `invites` — Single-use / token-based invite links
* `shouts` — Realtime shoutbox messages
* `posts` — Main activity feed entries
* `update_logs` — Site changelog/announcements
* `plans` — Group plans and polls
* `media_items` — Music & recommendation shelf
* `guestbook_entries` — Guestbook messages
* `gallery_items` — Shared photos

---

## Local Setup

1. Clone the repository and install dependencies:
   ```bash
   git clone [https://github.com/divyansh-singhhh/the-club.git](https://github.com/divyansh-singhhh/the-club.git)
   cd the-club
   npm install
