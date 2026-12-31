'use client';

import { useEffect, useState, useRef } from 'react';
import { createClient } from '@/lib/supabase/client';
import { sendShout } from '@/app/actions';

type Shout = {
  id: string;
  message: string;
  created_at: string;
  profiles: { display_name?: string; username?: string } | null;
};

function formatTime(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function LiveShoutbox({ initialShouts }: { initialShouts: Shout[] }) {
  const [shouts, setShouts] = useState<Shout[]>(initialShouts);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    setShouts(initialShouts);
  }, [initialShouts]);

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel('live-shouts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'shouts' },
        async (payload) => {
          console.log('Realtime shout payload:', payload);
          const row = payload.new as Record<string, string | undefined>;
          const id = row.id;
          if (!id) return;

          // Pull message text from whatever column name your table uses
          const message = row.message ?? row.body ?? row.content ?? '';
          const authorId = row.author_id ?? row.user_id;

          let displayName = 'member';
          if (authorId) {
            const { data: profile } = await supabase
              .from('profiles')
              .select('display_name, username')
              .eq('id', authorId)
              .maybeSingle();
            if (profile?.display_name) displayName = profile.display_name;
          }

          // Fallback: if payload didn't have the message text, fetch the row directly
          let finalMessage = message;
          let finalCreatedAt = row.created_at ?? new Date().toISOString();
          if (!finalMessage) {
            const { data: fullRow } = await supabase
              .from('shouts')
              .select('message, created_at')
              .eq('id', id)
              .maybeSingle();
            if (fullRow?.message) finalMessage = fullRow.message;
            if (fullRow?.created_at) finalCreatedAt = fullRow.created_at;
          }

          setShouts((prev) => {
            if (prev.some((s) => s.id === id)) return prev;
            return [
              {
                id,
                message: finalMessage || '(empty)',
                created_at: finalCreatedAt,
                profiles: { display_name: displayName },
              },
              ...prev,
            ].slice(0, 25);
          });
        }
      )
      .subscribe((status) => {
        console.log('Shoutbox realtime status:', status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  async function handleAction(formData: FormData) {
    formRef.current?.reset();
    await sendShout(formData);
  }

  return (
    <section className="dark-widget rounded overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#4a453e] text-xs uppercase tracking-wider flex items-center justify-between">
        <span>shoutbox // live</span>
        <span className="text-[10px] text-[#9e9689]">{shouts.length}</span>
      </div>
      <div className="p-3.5 space-y-2.5 max-h-72 overflow-y-auto text-xs">
        {shouts.length === 0 ? (
          <p className="text-[#9e9689]">no shouts yet — say hi!</p>
        ) : (
          shouts.map((s) => (
            <div key={s.id} className="border-b border-[#2e2b28] pb-2 space-y-0.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#ebd996] font-bold">{s.profiles?.display_name || 'member'}</span>
                <span className="text-[10px] text-[#8f877b]">{formatTime(s.created_at)}</span>
              </div>
              <p className="leading-snug">{s.message}</p>
            </div>
          ))
        )}
      </div>
      <form ref={formRef} action={handleAction} className="p-2.5 border-t border-[#4a453e] flex gap-1.5">
        <input
          type="text"
          name="message"
          maxLength={280}
          required
          placeholder="say something..."
          className="flex-1 min-w-0 bg-[#1a1816] border border-[#4a453e] px-2.5 py-1.5 text-xs"
        />
        <button type="submit" className="retro-btn text-xs font-bold px-3 py-1.5 shrink-0">send</button>
      </form>
    </section>
  );
}
