'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MessageCircle, Search, Shield } from 'lucide-react';
import type { ClubMember } from '@/lib/chat/types';
import { formatRelativeLastSeen } from '@/lib/chat/helpers';
import { useClubPresence } from './PresenceProvider';
import { useSignedUrls } from '@/hooks/useSignedUrls';
import Avatar from './Avatar';

export default function MembersClient({
  members,
  currentUserId,
}: {
  members: ClubMember[];
  currentUserId: string;
}) {
  const router = useRouter();
  const { onlineUserIds, lastSeenMap } = useClubPresence();
  const [query, setQuery] = useState('');
  const [startingId, setStartingId] = useState<string | null>(null);

  const avatarPaths = useMemo(
    () => members.map((m) => m.avatar_path).filter((p): p is string => Boolean(p)),
    [members]
  );
  const { avatarMap } = useSignedUrls({ avatarPaths });

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.display_name.toLowerCase().includes(q) ||
        m.username.toLowerCase().includes(q) ||
        (m.bio || '').toLowerCase().includes(q)
    );
  }, [members, query]);

  const startDm = async (memberId: string) => {
    setStartingId(memberId);
    try {
      const res = await fetch('/api/conversations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type: 'dm', other_user_id: memberId }),
      });
      const data = (await res.json()) as { id?: string };
      if (res.ok && data.id) {
        router.push(`/messages/${data.id}`);
      }
    } finally {
      setStartingId(null);
    }
  };

  return (
    <section className="retro-window">
      <div className="retro-titlebar flex flex-wrap items-center justify-between gap-2">
        <span>approved roster ({members.length} / 15)</span>
        <div className="relative w-full sm:w-56">
          <Search className="w-3.5 h-3.5 absolute left-2 top-1/2 -translate-y-1/2 club-muted pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Find a member..."
            className="w-full border border-[#26201a] bg-[#fbf8f1] pl-7 pr-2 py-1 text-xs"
          />
        </div>
      </div>

      <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
        {filtered.map((m) => {
          const isOnline = onlineUserIds.has(m.id);
          const lastSeen = lastSeenMap.get(m.id) || m.last_seen_at;
          const isMe = m.id === currentUserId;
          return (
            <div
              key={m.id}
              className="border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 flex flex-col gap-2.5"
            >
              <div className="flex items-start gap-3">
                <Link href={`/members/${m.username}`} className="shrink-0">
                  <Avatar
                    name={m.display_name}
                    src={m.avatar_path ? avatarMap[m.avatar_path] : m.avatar_url}
                    size="md"
                    online={isOnline}
                  />
                </Link>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <Link
                    href={`/members/${m.username}`}
                    className="font-bold text-sm hover:underline inline-flex items-center gap-1.5 flex-wrap"
                  >
                    <span className="truncate">{m.display_name}</span>
                    <span className="font-normal text-xs club-muted">@{m.username}</span>
                    {m.role === 'admin' && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded border border-[#9a4a46] bg-[#f4dedc] inline-flex items-center gap-0.5">
                        <Shield className="w-2.5 h-2.5" /> admin
                      </span>
                    )}
                  </Link>
                  <p className="text-[11px] club-muted">
                    {isOnline ? 'Online now' : formatRelativeLastSeen(lastSeen)}
                  </p>
                </div>
              </div>

              <p className="club-muted leading-relaxed line-clamp-2 flex-1">
                {m.bio || 'No bio written yet.'}
              </p>

              <div className="flex items-center gap-2 pt-1">
                <Link href={`/members/${m.username}`} className="retro-btn px-2.5 py-1 text-[11px]">
                  view shrine
                </Link>
                {!isMe && (
                  <button
                    type="button"
                    disabled={startingId === m.id}
                    onClick={() => void startDm(m.id)}
                    className="retro-btn px-2.5 py-1 text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                  >
                    <MessageCircle className="w-3 h-3" />
                    {startingId === m.id ? 'opening…' : 'message'}
                  </button>
                )}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <p className="club-muted sm:col-span-2 text-center py-6">No members match your search.</p>
        )}
      </div>
    </section>
  );
}
