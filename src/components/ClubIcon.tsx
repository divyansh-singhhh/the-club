'use client';

import {
  Home,
  Images,
  CalendarDays,
  Disc3,
  Users,
  Feather,
  SlidersHorizontal,
  KeyRound,
  LogOut,
  Radio,
  Sparkles,
  PlusSquare,
  Clock,
  ScrollText,
  Send,
  ShieldCheck,
  Stamp,
  Terminal,
  Bookmark,
} from 'lucide-react';

export type ClubIconName =
  | 'home'
  | 'gallery'
  | 'plans'
  | 'media'
  | 'members'
  | 'guestbook'
  | 'settings'
  | 'admin'
  | 'logout'
  | 'live'
  | 'spark'
  | 'post'
  | 'clock'
  | 'log'
  | 'send'
  | 'shield'
  | 'stamp'
  | 'terminal'
  | 'bookmark';

const ICON_MAP = {
  home: Home,
  gallery: Images,
  plans: CalendarDays,
  media: Disc3,
  members: Users,
  guestbook: Feather,
  settings: SlidersHorizontal,
  admin: KeyRound,
  logout: LogOut,
  live: Radio,
  spark: Sparkles,
  post: PlusSquare,
  clock: Clock,
  log: ScrollText,
  send: Send,
  shield: ShieldCheck,
  stamp: Stamp,
  terminal: Terminal,
  bookmark: Bookmark,
};

export function ClubIcon({
  name,
  className = 'h-3.5 w-3.5 shrink-0',
}: {
  name: ClubIconName;
  className?: string;
}) {
  const Icon = ICON_MAP[name];
  return <Icon className={className} strokeWidth={2.2} aria-hidden="true" />;
}
