'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Send, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatMessageTime } from '@/lib/chat/helpers';

export interface ShoutItem {
  id: string;
  author_id: string;
  message: string;
  created_at: string;
  author_name: string;
}

export default function LiveShoutbox({
  initialShouts,
  currentUserId,
  currentDisplayName,
  isAdmin,
}: {
  initialShouts: ShoutItem[];
  currentUserId: string;
  currentDisplayName: string;
  isAdmin: boolean;
}) {
  const [shouts, setShouts] = useState<ShoutItem[]>(initialShouts);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const supabase = useMemo(() => createClient(), []);
  const nameCacheRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    for (const s of initialShouts) {
      nameCacheRef.current.set(s.author_id, s.author_name);
    }
    nameCacheRef.current.set(currentUserId, currentDisplayName);
  }, [initialShouts, currentUserId, currentDisplayName]);

  useEffect(() => {
    const channel = supabase
      .channel('club:shouts-live')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'shouts' },
        async (payload) => {
          const row = payload.new as {
            id: string;
            author_id: string;
            message: string;
            created_at: string;
          };
          if (!row?.id) return;

          let authorName = nameCacheRef.current.get(row.author_id);
          if (!authorName) {
            const { data: prof } = await supabase
              .from('profiles')
              .select('display_name')
              .eq('id', row.author_id)
              .maybeSingle();
            const resolved = prof?.display_name || 'member';
            authorName = resolved;
            nameCacheRef.current.set(row.author_id, resolved);
          }

          setShouts((prev) => {
            if (prev.some((s) => s.id === row.id)) return prev;
            const filtered = prev.filter(
              (s) => !(s.id.startsWith('temp-') && s.author_id === row.author_id && s.message === row.message)
            );
            return [
              {
                id: row.id,
                author_id: row.author_id,
                message: row.message,
                created_at: row.created_at,
                author_name: authorName!,
              },
              ...filtered,
            ].slice(0, 40);
          });
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'shouts' },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (!oldRow?.id) return;
          setShouts((prev) => prev.filter((s) => s.id !== oldRow.id));
        }
      )
      .subscribe((status) => {
        setLive(status === 'SUBSCRIBED');
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const message = draft.trim();
    if (!message || sending) return;

    setError(null);
    setSending(true);
    setDraft('');

    const tempId = `temp-${Date.now()}`;
    const optimistic: ShoutItem = {
      id: tempId,
      author_id: currentUserId,
      message: message.slice(0, 280),
      created_at: new Date().toISOString(),
      author_name: currentDisplayName,
    };

    setShouts((prev) => [optimistic, ...prev].slice(0, 40));

    const { data, error: insertError } = await supabase
      .from('shouts')
      .insert({ author_id: currentUserId, message: message.slice(0, 280) })
      .select('id, author_id, message, created_at')
      .single();

    setSending(false);

    if (insertError || !data) {
      setShouts((prev) => prev.filter((s) => s.id !== tempId));
      setDraft(message);
      setError(insertError?.message || 'Could not post shout.');
      return;
    }

    setShouts((prev) => {
      if (prev.some((s) => s.id === data.id)) {
        return prev.filter((s) => s.id !== tempId);
      }
      return prev.map((s) =>
        s.id === tempId
          ? {
              ...s,
              id: data.id,
              created_at: data.created_at,
            }
          : s
      );
    });
  };

  const handleDelete = async (id: string) => {
    if (id.startsWith('temp-')) return;
    const prevSnapshot = shouts;
    setShouts((prev) => prev.filter((s) => s.id !== id));
    const { error: delError } = await supabase.from('shouts').delete().eq('id', id);
    if (delError) {
      setShouts(prevSnapshot);
      setError(delError.message);
    }
  };

  return (
    <section className="dark-widget rounded-md overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#4a453e] text-xs uppercase tracking-wider flex items-center justify-between">
        <span className="inline-flex items-center gap-2">
          <span
            className={`w-2 h-2 rounded-full ${live ? 'bg-[#53c47e] animate-pulse' : 'bg-[#8f877b]'}`}
            title={live ? 'Live connected' : 'Connecting...'}
          />
          shoutbox // {live ? 'live' : 'syncing'}
        </span>
        <span className="text-[10px] opacity-75">{shouts.length}</span>
      </div>

      <div className="p-3 space-y-2.5 max-h-80 overflow-y-auto text-xs">
        {shouts.length === 0 ? (
          <p className="opacity-70">no shouts yet — say hi!</p>
        ) : (
          shouts.map((s) => {
            const canDelete = !s.id.startsWith('temp-') && (s.author_id === currentUserId || isAdmin);
            return (
              <div
                key={s.id}
                className="group border-b border-[#2e2b28] pb-2 space-y-0.5 animate-msg-in"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold truncate" style={{ color: '#ebd996' }}>
                    {s.author_name}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <span className="text-[10px] opacity-65">
                      {s.id.startsWith('temp-') ? 'sending…' : formatMessageTime(s.created_at)}
                    </span>
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => handleDelete(s.id)}
                        aria-label="Delete shout"
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-0.5 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
                <p className="leading-snug break-words">{s.message}</p>
              </div>
            );
          })
        )}
      </div>

      {error && (
        <p className="px-3 py-1 text-[11px] bg-[#3d1818] border-t border-[#5a2626]">{error}</p>
      )}

      <form onSubmit={handleSubmit} className="p-2.5 border-t border-[#4a453e] flex gap-1.5">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          maxLength={280}
          placeholder="say something..."
          className="flex-1 min-w-0 bg-[#1a1816] border border-[#4a453e] px-2.5 py-1.5 text-xs"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send shout"
          className="retro-btn text-xs font-bold px-3 py-1.5 shrink-0 inline-flex items-center gap-1 disabled:opacity-50"
        >
          <Send className="w-3 h-3" />
        </button>
      </form>
    </section>
  );
}
