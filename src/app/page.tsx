export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { createPost, sendShout, signOutAction } from '@/app/actions';

export default async function HomePage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();

  const [{ count: memberCount }, { data: shouts }, { data: updates }, { data: posts }] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
    supabase
      .from('shouts')
      .select('id, message, created_at, profiles(display_name, username)')
      .order('created_at', { ascending: false })
      .limit(20),
    supabase.from('update_logs').select('id, entry, created_at').order('created_at', { ascending: false }).limit(8),
    supabase
      .from('posts')
      .select('id, content, created_at, profiles(display_name, username)')
      .order('created_at', { ascending: false })
      .limit(20),
  ]);

  const slots = String(memberCount ?? 1).padStart(2, '0');

  return (
    <div className="min-h-screen py-0 lg:py-6 px-0 lg:px-6">
      <div className="max-w-[1280px] mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="font-gothic text-3xl sm:text-4xl leading-none">the-club</h1>
            <p className="text-[11px] text-[#5e5548] mt-1">
              logged in as <strong>{profile.display_name}</strong> (@{profile.username})
            </p>
          </div>
          <div className="dark-widget px-3 py-1 text-base sm:text-lg tracking-widest">
            {slots} / 15 SLOTS
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[200px_1fr_280px] gap-4 p-3 sm:p-4 pb-20 lg:pb-4">
          <aside className="space-y-3">
            <div className="retro-window">
              <div className="retro-titlebar">directory</div>
              <nav className="p-2 flex flex-wrap lg:flex-col gap-1.5 text-xs">
                <Link href="/" className="retro-btn text-left font-bold">home</Link>
                <Link href="/gallery" className="retro-btn text-left">gallery</Link>
                <Link href="/plans" className="retro-btn text-left">plans & polls</Link>
                <Link href="/media" className="retro-btn text-left">music & recs</Link>
                <Link href="/members" className="retro-btn text-left">members</Link>
                <Link href="/guestbook" className="retro-btn text-left">guestbook</Link>
                <Link href="/settings" className="retro-btn text-left">settings</Link>
                {profile.role === 'admin' && (
                  <Link href="/admin" className="retro-btn text-left font-bold text-[#9a4a46]">admin desk</Link>
                )}
              </nav>
            </div>
            <form action={signOutAction}>
              <button type="submit" className="retro-btn w-full text-xs">log out</button>
            </form>
          </aside>

          <main className="space-y-4">
            <section className="retro-window">
              <div className="retro-titlebar">post to feed</div>
              <form action={createPost} className="p-3 space-y-2 text-xs">
                <textarea
                  name="content"
                  rows={3}
                  required
                  maxLength={1000}
                  placeholder="Write an update, thought, or poem..."
                  className="w-full border border-[#26201a] bg-[#fbf8f1] text-[#26201a] p-2 text-xs"
                />
                <div className="flex justify-end">
                  <button type="submit" className="retro-btn font-bold px-3 py-1">post update</button>
                </div>
              </form>
            </section>

            <section className="retro-window">
              <div className="retro-titlebar">activity feed</div>
              <div className="p-3 space-y-3 text-xs">
                {!posts?.length ? (
                  <p className="text-[#5e5548]">No posts yet. Be the first above!</p>
                ) : (
                  posts.map((p) => (
                    <article key={p.id} className="border border-[#26201a] bg-[#fbf8f1] p-3 space-y-1">
                      <div className="text-[11px] text-[#5e5548]">
                        <strong>{(p.profiles as { display_name?: string } | null)?.display_name || 'member'}</strong>
                        {' '}@{((p.profiles as { username?: string } | null)?.username) || 'user'}
                      </div>
                      <p className="whitespace-pre-wrap text-[#26201a]">{p.content}</p>
                    </article>
                  ))
                )}
              </div>
            </section>
          </main>

          <aside className="space-y-4">
            <section className="dark-widget">
              <div className="px-3 py-1.5 border-b border-[#4a453e] text-xs uppercase tracking-wider">shoutbox // live</div>
              <div className="p-3 space-y-2 max-h-60 overflow-y-auto text-xs">
                {!shouts?.length ? (
                  <p className="text-[#9e9689]">No shouts yet.</p>
                ) : (
                  shouts.map((s) => (
                    <div key={s.id} className="border-b border-[#2e2b28] pb-1.5">
                      <span className="text-[#ebd996]">
                        {(s.profiles as { display_name?: string } | null)?.display_name || 'member'}:
                      </span>{' '}
                      <span>{s.message}</span>
                    </div>
                  ))
                )}
              </div>
              <form action={sendShout} className="p-2 border-t border-[#4a453e] flex gap-1.5">
                <input
                  type="text"
                  name="message"
                  maxLength={280}
                  required
                  placeholder="say something..."
                  className="flex-1 min-w-0 bg-[#1a1816] text-[#f0e6d2] placeholder:text-[#787166] border border-[#4a453e] px-2 py-1 text-xs"
                />
                <button type="submit" className="retro-btn text-xs px-2.5 py-1 shrink-0">send</button>
              </form>
            </section>
            <section className="retro-window">
              <div className="retro-titlebar">update log</div>
              <div className="graph-paper p-3 text-xs space-y-1.5 min-h-28">
                {!updates?.length ? (
                  <p className="text-[#5e5548]">01. Vault initialized.</p>
                ) : (
                  updates.map((u) => <p key={u.id}>• {u.entry}</p>)
                )}
              </div>
            </section>
          </aside>
        </div>

        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-[#d6cec0] border-t border-[#26201a] grid grid-cols-4 gap-1 p-1.5 z-40">
          <Link href="/" className="retro-btn text-center text-xs py-2">home</Link>
          <Link href="/gallery" className="retro-btn text-center text-xs py-2">photos</Link>
          <Link href="/plans" className="retro-btn text-center text-xs py-2">plans</Link>
          <Link href={profile.role === 'admin' ? '/admin' : '/settings'} className="retro-btn text-center text-xs py-2">
            {profile.role === 'admin' ? 'admin' : 'shrine'}
          </Link>
        </nav>
      </div>
    </div>
  );
}
