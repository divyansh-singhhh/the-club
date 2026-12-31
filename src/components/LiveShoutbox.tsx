'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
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
    minute: '2-digit', timeZone: "Asia/Kolkata" });
}

export default function LiveShoutbox({ initialShouts }: { initialShouts: Shout[] }) {
  const router = useRouter();
  const [shouts, setShouts] = useState<Shout[]>(initialShouts);
  const [status, setStatus] = useState<string>('connecting');
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) setShouts(initialShouts);
    });
    return () => { cancelled = true; };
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

    // Fallback sync so new messages still appear without manual refresh
    const pollTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void fetchLatest();
      }
    }, 3000);

    return () => {
      active = false;
      window.clearInterval(pollTimer);
      void supabase.removeChannel(channel);
    };
  }, []);

  async function handleAction(formData: FormData) {
    formRef.current?.reset();
    await sendShout(formData);
    router.refresh();
  }

  return (
    <section className="dark-widget rounded overflow-hidden">
      <div className="px-3.5 py-2 border-b border-[#4a453e] text-xs uppercase tracking-wider flex items-center justify-between">
        <span>shoutbox // {status}</span>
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
        <input className="!bg-white !text-[#2c2119] placeholder:!text-[#7a6855] !bg-white !text-[#2c2119] placeholder:!text-[#7a6855] flex-1 min-w-0 bg-[#1a1816] border border-[#4a453e] px-2.5 py-1.5 text-xs"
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
