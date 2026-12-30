'use client';

import { useState } from 'react';
import Link from 'next/link';
import {
  Home,
  MessageCircle,
  Image as ImageIcon,
  Calendar,
  Music2,
  Users,
  Feather,
  Settings,
  KeyRound,
  LogOut,
  Menu,
  X,
} from 'lucide-react';
import { signOutAction } from '@/app/actions';
import { PresenceProvider, useClubPresence } from './PresenceProvider';

type ProfileLike = {
  id: string;
  display_name: string;
  username: string;
  role: string;
};

const NAV_ITEMS = [
  { href: '/', label: 'home', Icon: Home },
  { href: '/messages', label: 'messages', Icon: MessageCircle },
  { href: '/gallery', label: 'gallery', Icon: ImageIcon },
  { href: '/plans', label: 'plans & polls', Icon: Calendar },
  { href: '/media', label: 'music & recs', Icon: Music2 },
  { href: '/members', label: 'members', Icon: Users },
  { href: '/guestbook', label: 'guestbook', Icon: Feather },
  { href: '/settings', label: 'settings', Icon: Settings },
];

function ShellInner({
  profile,
  title,
  activePath,
  memberCount,
  rightRail,
  fullWidthContent = false,
  children,
}: {
  profile: ProfileLike;
  title: string;
  activePath: string;
  memberCount?: number | null;
  rightRail?: React.ReactNode;
  fullWidthContent?: boolean;
  children: React.ReactNode;
}) {
  const { totalUnread, onlineUserIds } = useClubPresence();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const slots = memberCount != null ? String(memberCount).padStart(2, '0') : null;
  const gridClass = rightRail
    ? 'grid grid-cols-1 lg:grid-cols-[210px_1fr_300px] gap-4'
    : 'grid grid-cols-1 lg:grid-cols-[210px_1fr] gap-4';

  const navLinkClass = (href: string) => {
    const isActive =
      href === '/' ? activePath === '/' : activePath === href || activePath.startsWith(`${href}/`);
    return `retro-btn flex items-center justify-between gap-2 text-left px-2.5 py-1.5 text-xs ${
      isActive ? 'font-bold bg-[#e6dfd1] border-[#7a1212]' : ''
    }`;
  };

  return (
    <div className="min-h-screen py-0 lg:py-6 px-0 lg:px-6 overflow-x-clip">
      <div className="max-w-[1340px] mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              aria-label="Toggle club menu"
              className="lg:hidden retro-btn p-1.5"
            >
              {drawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
            <div className="min-w-0">
              <h1 className="font-gothic text-3xl sm:text-4xl leading-none truncate">{title}</h1>
              <p className="text-xs club-muted mt-0.5 truncate">
                logged in as <strong>{profile.display_name}</strong> (@{profile.username})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onlineUserIds.size > 0 && (
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] px-2.5 py-1 rounded border border-[#26201a] bg-[#fbf8f1]">
                <span className="w-2 h-2 rounded-full bg-[#2f7d4d]" />
                {onlineUserIds.size} online
              </span>
            )}
            {slots && (
              <div className="dark-widget px-3 py-1.5 rounded text-xs sm:text-sm tracking-widest font-mono">
                {slots} / 15 MEMBERS
              </div>
            )}
          </div>
        </header>

        {/* Mobile slide-down drawer for full navigation */}
        {drawerOpen && (
          <div className="lg:hidden border-b border-[#26201a] bg-[#efe9dc] p-3 space-y-2 animate-fade-in">
            <nav className="grid grid-cols-2 gap-1.5">
              {NAV_ITEMS.map(({ href, label, Icon }) => (
                <Link
                  key={href}
                  href={href}
                  onClick={() => setDrawerOpen(false)}
                  className={navLinkClass(href)}
                >
                  <span className="flex items-center gap-1.5 truncate">
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{label}</span>
                  </span>
                  {href === '/messages' && totalUnread > 0 && (
                    <span className="club-badge">{totalUnread > 99 ? '99+' : totalUnread}</span>
                  )}
                </Link>
              ))}
              {profile.role === 'admin' && (
                <Link
                  href="/admin"
                  onClick={() => setDrawerOpen(false)}
                  className={`${navLinkClass('/admin')} font-bold`}
                >
                  <span className="flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" />
                    admin desk
                  </span>
                </Link>
              )}
            </nav>
            <form action={signOutAction}>
              <button type="submit" className="retro-btn w-full text-xs py-1.5 flex items-center justify-center gap-1.5">
                <LogOut className="w-3.5 h-3.5" /> log out
              </button>
            </form>
          </div>
        )}

        <div className={`${fullWidthContent ? 'p-2 sm:p-4' : 'p-3 sm:p-5'} pb-20 lg:pb-5 ${gridClass}`}>
          <aside className="hidden lg:block space-y-3">
            <div className="retro-window">
              <div className="retro-titlebar">directory</div>
              <nav className="p-2.5 flex flex-col gap-1.5">
                {NAV_ITEMS.map(({ href, label, Icon }) => (
                  <Link key={href} href={href} className={navLinkClass(href)}>
                    <span className="flex items-center gap-2 truncate">
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{label}</span>
                    </span>
                    {href === '/messages' && totalUnread > 0 && (
                      <span className="club-badge">{totalUnread > 99 ? '99+' : totalUnread}</span>
                    )}
                  </Link>
                ))}
                {profile.role === 'admin' && (
                  <Link
                    href="/admin"
                    className={`${navLinkClass('/admin')} font-bold ${
                      activePath === '/admin' ? 'bg-[#f4dedc] border-[#9a4a46]' : ''
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      admin desk
                    </span>
                  </Link>
                )}
              </nav>
            </div>
            <form action={signOutAction}>
              <button
                type="submit"
                className="retro-btn w-full text-xs py-1.5 flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> log out
              </button>
            </form>
          </aside>

          <main className="space-y-4 min-w-0">{children}</main>

          {rightRail && <aside className="space-y-4 min-w-0">{rightRail}</aside>}
        </div>

        {/* Mobile bottom tab bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-[#d6cec0] border-t border-[#26201a] grid grid-cols-5 gap-1 px-2 py-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] z-40">
          <Link href="/" className={`retro-btn flex flex-col items-center justify-center text-[10px] py-1 gap-0.5 ${activePath === '/' ? 'font-bold bg-[#e6dfd1]' : ''}`}>
            <Home className="w-3.5 h-3.5" />
            home
          </Link>
          <Link href="/messages" className={`retro-btn relative flex flex-col items-center justify-center text-[10px] py-1 gap-0.5 ${activePath.startsWith('/messages') ? 'font-bold bg-[#e6dfd1]' : ''}`}>
            <MessageCircle className="w-3.5 h-3.5" />
            chat
            {totalUnread > 0 && (
              <span className="club-badge absolute -top-1 -right-1 text-[9px] px-1 min-w-[16px]">
                {totalUnread > 9 ? '9+' : totalUnread}
              </span>
            )}
          </Link>
          <Link href="/gallery" className={`retro-btn flex flex-col items-center justify-center text-[10px] py-1 gap-0.5 ${activePath === '/gallery' ? 'font-bold bg-[#e6dfd1]' : ''}`}>
            <ImageIcon className="w-3.5 h-3.5" />
            photos
          </Link>
          <Link href="/members" className={`retro-btn flex flex-col items-center justify-center text-[10px] py-1 gap-0.5 ${activePath.startsWith('/members') ? 'font-bold bg-[#e6dfd1]' : ''}`}>
            <Users className="w-3.5 h-3.5" />
            club
          </Link>
          <Link
            href={profile.role === 'admin' ? '/admin' : '/settings'}
            className={`retro-btn flex flex-col items-center justify-center text-[10px] py-1 gap-0.5 ${activePath === '/admin' || activePath === '/settings' ? 'font-bold bg-[#e6dfd1]' : ''}`}
          >
            {profile.role === 'admin' ? <KeyRound className="w-3.5 h-3.5" /> : <Settings className="w-3.5 h-3.5" />}
            {profile.role === 'admin' ? 'admin' : 'shrine'}
          </Link>
        </nav>
      </div>
    </div>
  );
}

export default function ClubShell(props: {
  profile: ProfileLike;
  title: string;
  activePath: string;
  memberCount?: number | null;
  rightRail?: React.ReactNode;
  fullWidthContent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <PresenceProvider userId={props.profile.id}>
      <ShellInner {...props} />
    </PresenceProvider>
  );
}
