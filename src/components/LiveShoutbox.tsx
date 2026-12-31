'use client';

import { useEffect, useOptimistic, useRef, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { sendShout } from '@/app/actions';

type Shout = {
  id: string;
  message: string;
  created_at: string;
  profiles: { display_name?: string; username?: string } | null;
  pending?: boolean;
};

function formatTime(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  });
}

export default function LiveShoutbox({ initialShouts }: { initialShouts: Shout[] }) {
  const [shouts, setShouts] = useState<Shout[]>(initialShouts);
  const [status, setStatus] = useState<string>('connecting');
  const [optimisticShouts, addOptimisticShout] = useOptimistic(
    shouts,
    (current: Shout[], newShout: Shout) => [newShout, ...current].slice(0, 25)
  );
  const formRef = useRef<HTMLFormElement>(null);
  const statusRef = useRef(status);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setShouts(initialShouts);
    });
    return () => {
      cancelled = true;
    };
  }, [initialShouts]);

  useEffect(() => {
    const supabase = createClient();
    let active = true;

    async function fetchLatest() {
      const { data, error } = await supabase
        .from('shouts')
        .select('id, message, created_at, profiles(display_name, username)')
        .order('created_at', { ascending: false })
        .limit(25);

      if (!active || error || !data) return;
      setShouts(data as unknown as Shout[]);
    }

    const channel = supabase
      .channel('live-shouts')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'shouts' },
        async (payload) => {
          const row = payload.new as Record<string, string | undefined>;
          const id = row.id;
          if (!id) return;

          const { data: fullShout } = await supabase
            .from('shouts')
            .select('id, message, created_at, profiles(display_name, username)')
            .eq('id', id)
            .maybeSingle();

          if (!active) return;

          if (fullShout) {
            setShouts((prev) => {
              if (prev.some((s) => s.id === fullShout.id)) return prev;
              return [fullShout as unknown as Shout, ...prev].slice(0, 25);
            });
          } else {
            await fetchLatest();
          }
        }
      )
      .subscribe((s) => {
        if (!active) return;
        setStatus(s.toLowerCase());
      });

    // Only fall back to polling if Realtime isn't subscribed
    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible' && statusRef.current !== 'subscribed') {
        void fetchLatest();
      }
    }, 8000);

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      void supabase.removeChannel(channel);
    };
  }, []);

  async function handleAction(formData: FormData) {
    const message = String(formData.get('message') || '').trim();
    if (!message) return;

    formRef.current?.reset();
    addOptimisticShout({
      id: `temp-${Date.now()}`,
      message: message.slice(0, 280),
      created_at: new Date().toISOString(),
      profiles: { display_name: 'you' },
      pending: true,
    });

    await sendShout(formData);
  }

  return (
    <section className="dark-widget rounded overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#4a453e] text-xs uppercase tracking-wider flex items-center justify-between">
        <span>shoutbox {'//'} {status}</span>
        <span className="text-[10px] text-[#9e9689]">{optimisticShouts.length}</span>
      </div>
      <div className="p-3.5 space-y-2.5 max-h-72 overflow-y-auto text-xs">
        {optimisticShouts.length === 0 ? (
          <p className="text-[#9e9689]">no shouts yet — say hi!</p>
        ) : (
          optimisticShouts.map((s) => (
            <div
              key={s.id}
              className={`border-b border-[#2e2b28] pb-2 space-y-0.5 ${s.pending ? 'opacity-60' : ''}`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#5c1922] font-bold">{s.profiles?.display_name || 'member'}</span>
                <span className="text-[10px] text-[#8f877b]">
                  {s.pending ? 'sending...' : formatTime(s.created_at)}
                </span>
              </div>
              <p className="leading-snug">{s.message}</p>
            </div>
          ))
        )}
      </div>
      <form ref={formRef} action={handleAction} className="p-2.5 border-t border-[#4a453e] flex gap-1.5">
        <input
          className="!bg-white !text-[#2c2119] placeholder:!text-[#7a6855] flex-1 min-w-0 border border-[#4a453e] px-2.5 py-1.5 text-xs"
          type="text"
          name="message"
          maxLength={280}
          required
          placeholder="say something..."
        />
        <button type="submit" className="retro-btn text-xs font-bold px-3 py-1.5 shrink-0">send</button>
      </form>
    </section>
  );
}
