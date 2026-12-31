import type { ReactNode } from 'react';
import Link from 'next/link';
import LiveShoutbox from '@/components/LiveShoutbox';

type ClubProfile = {
  display_name?: string | null;
  username?: string | null;
  role?: string | null;
  status?: string | null;
} | null;

type Shout = {
  id: string;
  content: string;
  created_at: string;
  author_id?: string | null;
  profiles?: {
    display_name?: string | null;
    username?: string | null;
  } | null;
};

const NAV_ITEMS = [
  { label: 'home', icon: '⌂', href: '/' },
  { label: 'gallery', icon: '❖', href: '/gallery' },
  { label: 'polls', icon: '✦', href: '/plans' },
  { label: 'music', icon: '♫', href: '/media' },
  { label: 'members', icon: '♟', href: '/members' },
  { label: 'guestbook', icon: '✎', href: '/guestbook' },
  { label: 'settings', icon: '⚙', href: '/settings' },
  { label: 'admin', icon: '🗝', href: '/admin' },
];

export default function ClubShell({
  profile = null,
  title = 'the-club',
  activePath = '/',
  memberCount = 0,
  initialShouts = [],
  children,
}: {
  profile?: ClubProfile;
  title?: string;
  activePath?: string;
  memberCount?: number | null;
  initialShouts?: Shout[];
  children?: ReactNode;
}) {
  const safeCount = typeof memberCount === 'number' ? memberCount : 0;
  const memberLabel = profile?.display_name || profile?.username || 'member';

  return (
    <div className="lace-frame min-h-screen px-4 py-5 sm:px-8 sm:py-7">
      <div className="mx-auto max-w-[1280px] space-y-6">
        {/* ORNATE GOTHIC BANNER */}
        <header className="card-lace tape-corners relative px-4 py-5 text-center sm:px-8 sm:py-6">
          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <span className="hidden text-xl text-[#5c1922] sm:inline" aria-hidden="true">
              ❧ ✧ ☙
            </span>
            <h1
              className="text-5xl tracking-wider text-[#2c2119] drop-shadow-[0_2px_0_rgba(255,255,255,0.8)] sm:text-6xl"
              style={{ fontFamily: 'var(--font-gothic)' }}
            >
              THE CLUB
            </h1>
            <span className="hidden text-xl text-[#5c1922] sm:inline" aria-hidden="true">
              ❧ ✧ ☙
            </span>
          </div>

          <div className="mx-auto my-2 flex max-w-md items-center gap-2">
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#8c7355] to-transparent" />
            <span className="text-[10px] text-[#5c1922]">✦</span>
            <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#8c7355] to-transparent" />
          </div>

          <p
            className="text-xs uppercase tracking-[0.2em] text-[#5c4938]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {title} {'//'} welcome back, {memberLabel} • {String(safeCount).padStart(2, '0')} / 15 MEMBERS
          </p>

          <div className="marquee-wrap crt-strip mt-3 overflow-hidden rounded border border-[#7d6549] bg-[#2c2119] py-1 text-[11px] text-[#f4ead2]">
            <div className="marquee-track gap-8 px-4" style={{ fontFamily: 'var(--font-mono)' }}>
              <span>✦ WELCOME TO THE CLUB // PRIVATE ARCHIVE ✦</span>
              <span>♫ NOW SPINNING: TV GIRL — LOVERS ROCK ♫</span>
              <span>🗝 15-MEMBER CAP • NO ALGORITHMS • IST LIVE 🗝</span>
              <span>✦ WELCOME TO THE CLUB // PRIVATE ARCHIVE ✦</span>
              <span>♫ NOW SPINNING: TV GIRL — LOVERS ROCK ♫</span>
              <span>🗝 15-MEMBER CAP • NO ALGORITHMS • IST LIVE 🗝</span>
            </div>
          </div>
        </header>

        {/* 3-COLUMN SCRAPBOOK LAYOUT */}
        <main className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* LEFT RAIL */}
          <aside className="space-y-6 lg:col-span-3">
            <section className="card-lace tape-corners p-4">
              <h2
                className="mb-3 border-b border-dashed border-[#8c7355]/70 pb-1.5 text-center text-2xl font-bold text-[#5c1922]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                Directory
              </h2>
              <nav className="grid grid-cols-2 gap-2 text-sm" style={{ fontFamily: 'var(--font-mono)' }}>
                {NAV_ITEMS.map((item) => {
                  const isActive = activePath === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`btn-vintage flex items-center justify-center gap-1.5 rounded px-2 py-1.5 text-xs font-bold ${
                        isActive ? 'ring-2 ring-[#5c1922] bg-[#fbf4e2]' : ''
                      }`}
                    >
                      <span className="text-[#5c1922]">{item.icon}</span>
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </section>

            {/* Stamp / Polaroid Club Card */}
            <section className="card-parchment tape-corners p-4">
              <div className="mb-2.5 flex items-center justify-between border-b border-dashed border-[#8c7355]/60 pb-1">
                <h3
                  className="text-xl font-bold text-[#2c2119]"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  About the Club
                </h3>
                <span className="rounded border border-[#5c1922]/40 bg-[#5c1922]/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#5c1922]">
                  EST. 2026
                </span>
              </div>
              <p
                className="text-xs leading-relaxed text-[#4a3b2e]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                Chikna Chamela
              </p>
            </section>

            {/* Y2K WebDeck Mini-Player */}
            <section className="card-lace crt-strip overflow-hidden border-[#2c2119] bg-[#1a1512]">
              <div className="flex items-center justify-between border-b border-[#7d6549] bg-[#2c2119] px-3 py-1 text-[10px] font-bold uppercase tracking-widest text-[#f4ead2]" style={{ fontFamily: 'var(--font-mono)' }}>
                <span>webdeck.exe</span>
                <span className="text-[#f26ca7]">● rec</span>
              </div>
              <div className="flex items-center justify-between gap-3 bg-[#13100e] px-3 py-2.5 text-[#f4ead2]">
                <div className="min-w-0">
                  <p className="truncate font-mono text-[11px] font-bold text-[#e6ecf5]">Lovers Rock</p>
                  <p className="truncate font-mono text-[10px] text-[#b8a99a]">TV Girl</p>
                </div>
                <div className="flex h-6 items-end gap-0.5" aria-hidden="true">
                  <span className="eq-bar" />
                  <span className="eq-bar" />
                  <span className="eq-bar" />
                  <span className="eq-bar" />
                  <span className="eq-bar" />
                </div>
              </div>
              <div className="flex items-center justify-between bg-[#2c2119] px-3 py-1.5 font-mono text-[10px] text-[#e8dcc2]">
                <span>00:42 / 03:33</span>
                <Link href="/media" className="underline decoration-dotted hover:text-[#f26ca7]">
                  open deck →
                </Link>
              </div>
            </section>

            {/* 88x31 Y2K / Neocities Stamp Rack */}
            <section className="card-parchment p-3">
              <p
                className="mb-2 text-center text-[10px] uppercase tracking-widest text-[#6b5847]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                ✧ club stamps ✧
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <span className="badge-88x31 bg-[#2c2119] text-[#f4ead2]">
                  <span>THE-CLUB</span>
                  <span className="text-[#e0a96d]">15 CAP</span>
                </span>
                <span className="badge-88x31 bg-[#5c1922] text-[#f8f1df]">
                  <span>NO ALGO</span>
                  <span className="text-[#f3d299]">PURE WEB</span>
                </span>
                <span className="badge-88x31 bg-[#e8dcc2] text-[#2c2119]">
                  <span>INVITE</span>
                  <span className="text-[#5c1922]">ONLY 🗝</span>
                </span>
                <span className="badge-88x31 bg-[#3a4a3c] text-[#eef2e6]">
                  <span>IST LIVE</span>
                  <span className="text-[#b8d4b8]">24H WIPE</span>
                </span>
              </div>
            </section>
          </aside>

          {/* CENTER FEED */}
          <section className="space-y-5 lg:col-span-6">
            <div>
              <div className="folder-tab">
                <span className="text-xs text-[#5c1922]">📌</span>
                <h2
                  className="text-xl font-bold capitalize text-[#5c1922]"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  {title}
                </h2>
              </div>
              <div className="card-parchment rounded-tl-none p-4 sm:p-5">
                {children}
              </div>
            </div>
          </section>

          {/* RIGHT RAIL */}
          <aside className="space-y-6 lg:col-span-3">
            <div className="card-lace tape-corners overflow-hidden border-[#5c1922]">
              <div className="header-crimson flex items-center justify-between px-3 py-2">
                <span className="text-lg font-bold tracking-wide" style={{ fontFamily: 'var(--font-serif)' }}>
                  Shoutbox {'//'} Live
                </span>
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              </div>
              <div className="shoutbox-shell p-2.5">
                <LiveShoutbox initialShouts={initialShouts as never} />
              </div>
            </div>

            <section className="card-graph tape-corners p-4">
              <div className="mb-2 flex items-center justify-between border-b border-dashed border-[#8c7355]/70 pb-1">
                <h3
                  className="text-xl font-bold text-[#5c1922]"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  Update Log
                </h3>
                <span className="text-xs text-[#5c1922]">✎</span>
              </div>
              <ul
                className="space-y-1.5 text-xs text-[#3b2e23]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <li>• Vault initialized.</li>
                <li>• Shoutbox live in IST (24h reset).</li>
                <li>• Scrapbook &amp; lace theme applied.</li>
              </ul>
            </section>
          </aside>
        </main>
      </div>
    </div>
  );
}
