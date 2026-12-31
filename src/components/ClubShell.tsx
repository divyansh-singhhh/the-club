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
  { label: 'home', href: '/' },
  { label: 'gallery', href: '/gallery' },
  { label: 'polls', href: '/plans' },
  { label: 'music', href: '/media' },
  { label: 'members', href: '/members' },
  { label: 'guestbook', href: '/guestbook' },
  { label: 'settings', href: '/settings' },
  { label: 'admin', href: '/admin' },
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
    <div className="min-h-screen px-3 py-4 sm:px-6 sm:py-6">
      <div className="mx-auto max-w-[1260px] space-y-5">
        <header className="card-parchment relative overflow-hidden px-4 py-5 text-center sm:py-6">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-1.5 bg-[#8c7355]/30" />
          <h1
            className="text-5xl tracking-wide text-[#2c2119] sm:text-6xl"
            style={{ fontFamily: 'var(--font-gothic)' }}
          >
            THE CLUB
          </h1>
          <p
            className="mt-1.5 text-xs uppercase tracking-[0.2em] text-[#6b5847]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {title} {'//'} welcome back, {memberLabel} • {String(safeCount).padStart(2, '0')} / 15 MEMBERS
          </p>
        </header>

        <main className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <aside className="space-y-5 lg:col-span-3">
            <section className="card-parchment p-4">
              <h2
                className="mb-3 border-b border-dashed border-[#8c7355]/60 pb-1.5 text-center text-2xl text-[#2c2119]"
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
                      className={`btn-vintage flex items-center justify-center rounded px-2 py-1.5 text-xs font-bold ${
                        isActive ? 'ring-2 ring-[#5c1922]' : ''
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}
              </nav>
            </section>

            <section className="card-parchment p-4">
              <h3
                className="mb-2 text-center text-xl text-[#2c2119]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                About the Club
              </h3>
              <p
                className="text-xs leading-relaxed text-[#4a3b2e]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                A private, invite-only corner of the web for the circle. Drop thoughts, poems, updates, and shoutouts—no algorithms, no noise.
              </p>
            </section>
          </aside>

          <section className="space-y-5 lg:col-span-6">
            <div className="space-y-4">
              <div className="card-parchment px-4 py-2">
                <h2
                  className="text-2xl font-bold text-[#5c1922]"
                  style={{ fontFamily: 'var(--font-serif)' }}
                >
                  {title}
                </h2>
              </div>
              {children}
            </div>
          </section>

          <aside className="space-y-5 lg:col-span-3">
            <div className="card-parchment overflow-hidden border-[#5c1922]">
              <div className="header-crimson flex items-center justify-between px-3 py-2">
                <span className="text-lg font-bold tracking-wide" style={{ fontFamily: 'var(--font-serif)' }}>
                  Shoutbox // Live
                </span>
                <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399]" />
              </div>
              <div className="p-2.5 shoutbox-shell">
                <LiveShoutbox initialShouts={initialShouts as never} />
              </div>
            </div>

            <section className="card-graph p-4">
              <h3
                className="mb-2 border-b border-dashed border-[#8c7355]/60 pb-1 text-xl font-bold text-[#5c1922]"
                style={{ fontFamily: 'var(--font-serif)' }}
              >
                Update Log
              </h3>
              <ul
                className="space-y-1.5 text-xs text-[#3b2e23]"
                style={{ fontFamily: 'var(--font-mono)' }}
              >
                <li>• Vault initialized.</li>
                <li>• Shoutbox live updates active.</li>
                <li>• Scrapbook theme applied.</li>
              </ul>
            </section>
          </aside>
        </main>
      </div>
    </div>
  );
}
