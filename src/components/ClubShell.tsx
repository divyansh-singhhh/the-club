import Link from 'next/link';
import { signOutAction } from '@/app/actions';

type ProfileLike = {
  display_name: string;
  username: string;
  role: string;
};

const NAV_ITEMS = [
  { href: '/', label: 'home', icon: '🏠' },
  { href: '/gallery', label: 'gallery', icon: '🖼️' },
  { href: '/plans', label: 'plans & polls', icon: '📅' },
  { href: '/media', label: 'music & recs', icon: '🎵' },
  { href: '/members', label: 'members', icon: '👥' },
  { href: '/guestbook', label: 'guestbook', icon: '✍️' },
  { href: '/settings', label: 'settings', icon: '⚙️' },
];

export default function ClubShell({
  profile,
  title,
  activePath,
  memberCount,
  children,
}: {
  profile: ProfileLike;
  title: string;
  activePath: string;
  memberCount?: number | null;
  children: React.ReactNode;
}) {
  const slots = memberCount != null ? String(memberCount).padStart(2, '0') : null;

  return (
    <div className="min-h-screen py-0 lg:py-6 px-0 lg:px-6">
      <div className="max-w-[1280px] mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-gothic text-3xl sm:text-4xl leading-none">{title}</h1>
            <p className="text-xs text-[#5e5548] mt-1">
              logged in as <strong>{profile.display_name}</strong> (@{profile.username})
            </p>
          </div>
          {slots && (
            <div className="dark-widget px-3.5 py-1.5 rounded text-sm sm:text-base tracking-widest">
              {slots} / 15 MEMBERS
            </div>
          )}
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[210px_1fr] gap-4 p-3 sm:p-5 pb-24 lg:pb-5">
          <aside className="space-y-3">
            <div className="retro-window">
              <div className="retro-titlebar">directory</div>
              <nav className="p-2.5 flex flex-wrap lg:flex-col gap-1.5 text-xs">
                {NAV_ITEMS.map((item) => {
                  const isActive = activePath === item.href;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`retro-btn text-left px-2.5 py-1.5 ${
                        isActive ? 'font-bold bg-[#e6dfd1] border-[#7a1212]' : ''
                      }`}
                    >
                      {item.icon} {item.label}
                    </Link>
                  );
                })}
                {profile.role === 'admin' && (
                  <Link
                    href="/admin"
                    className={`retro-btn text-left font-bold text-[#9a4a46] px-2.5 py-1.5 ${
                      activePath === '/admin' ? 'bg-[#f4dedc] border-[#9a4a46]' : ''
                    }`}
                  >
                    🔑 admin desk
                  </Link>
                )}
              </nav>
            </div>
            <form action={signOutAction}>
              <button type="submit" className="retro-btn w-full text-xs py-1.5">
                log out
              </button>
            </form>
          </aside>

          <main className="space-y-4 min-w-0">{children}</main>
        </div>

        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-[#d6cec0] border-t border-[#26201a] grid grid-cols-4 gap-1.5 p-2 z-40">
          <Link href="/" className={`retro-btn text-center text-xs py-2 ${activePath === '/' ? 'font-bold' : ''}`}>home</Link>
          <Link href="/gallery" className={`retro-btn text-center text-xs py-2 ${activePath === '/gallery' ? 'font-bold' : ''}`}>photos</Link>
          <Link href="/plans" className={`retro-btn text-center text-xs py-2 ${activePath === '/plans' ? 'font-bold' : ''}`}>plans</Link>
          <Link
            href={profile.role === 'admin' ? '/admin' : '/settings'}
            className={`retro-btn text-center text-xs py-2 ${activePath === '/admin' || activePath === '/settings' ? 'font-bold' : ''}`}
          >
            {profile.role === 'admin' ? 'admin' : 'shrine'}
          </Link>
        </nav>
      </div>
    </div>
  );
}
