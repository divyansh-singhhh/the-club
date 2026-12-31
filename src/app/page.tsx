export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { createPost, signOutAction } from '@/app/actions';
import LiveShoutbox from '@/components/LiveShoutbox';
import ClubShell from '@/components/ClubShell';

function formatTime(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default async function HomePage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();

  const [{ count: memberCount }, { data: shouts }, { data: updates }, { data: posts }] = await Promise.all([
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
    supabase
      .from('shouts')
      .select('id, message, created_at, profiles(display_name, username)')
      .order('created_at', { ascending: false })
      .limit(25),
    supabase
      .from('update_logs')
      .select('id, entry, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('posts')
      .select('id, content, created_at, profiles(display_name, username)')
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  const slots = String(memberCount ?? 1).padStart(2, '0');

  return (
    <div className="min-h-screen py-0 lg:py-6 px-0 lg:px-6">
      <div className="max-w-[1280px] mx-auto card-lace tape-corners lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-5 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-gothic text-3xl sm:text-4xl leading-none">the-club</h1>
            <p className="text-xs text-[#5e5548] mt-1">
              welcome back, <strong>{profile.display_name}</strong> (@{profile.username})
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="dark-widget px-3.5 py-1.5 rounded text-sm sm:text-base tracking-widest">
              {slots} / 15 MEMBERS
            </div>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-[210px_1fr_300px] gap-4 p-3 sm:p-5 pb-24 lg:pb-5">
          <aside className="space-y-3">
            <div className="card-lace tape-corners">
              <div className="header-crimson px-3 py-1.5 text-sm font-bold tracking-wide">directory</div>
              <nav className="p-2.5 flex flex-wrap lg:flex-col gap-1.5 text-xs">
                <Link href="/" className="retro-btn text-left font-bold bg-[#e6dfd1] border-[#7a1212] px-2.5 py-1.5">
                  🏠 home
                </Link>
                <Link href="/gallery" className="retro-btn text-left px-2.5 py-1.5">🖼️ gallery</Link>
                <Link href="/plans" className="retro-btn text-left px-2.5 py-1.5">📅 plans & polls</Link>
                <Link href="/media" className="retro-btn text-left px-2.5 py-1.5">🎵 music & recs</Link>
                <Link href="/members" className="retro-btn text-left px-2.5 py-1.5">👥 members</Link>
                <Link href="/guestbook" className="retro-btn text-left px-2.5 py-1.5">✍️ guestbook</Link>
                <Link href="/settings" className="retro-btn text-left px-2.5 py-1.5">⚙️ settings</Link>
                {profile.role === 'admin' && (
                  <Link href="/admin" className="retro-btn text-left font-bold text-[#9a4a46] px-2.5 py-1.5">
                    🔑 admin desk
                  </Link>
                )}
              </nav>
            </div>
            <form action={signOutAction}>
              <button type="submit" className="btn-vintage rounded px-3.5 py-1.5 text-xs font-bold retro-btn w-full text-xs py-1.5">log out</button>
            </form>
          </aside>

          <main className="space-y-4 min-w-0">

      <div className="mb-5 space-y-4">
        <div className="card-lace tape-corners overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#7d6549] bg-[#2c2119] px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-widest text-[#f4ead2]">
            <span>club_home.exe</span>
            <span className="text-[#f26ca7]">● online</span>
          </div>
          <div className="crt-strip flex flex-wrap items-center justify-between gap-3 bg-[#1a1512] px-4 py-3 text-[#f4ead2]">
            <div>
              <p className="font-mono text-xs font-bold tracking-wider text-[#e6ecf5]">
                ✦ WELCOME TO THE ARCHIVE ✦
              </p>
              <p className="mt-0.5 font-mono text-[10px] text-[#b8a99a]">
                no algorithm • 15-member cap • pure scrapbook web
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <span className="badge-88x31 bg-[#5c1922] text-[#f8f1df]">
                <span>LIVE</span>
                <span className="text-[#f3d299]">IST FEED</span>
              </span>
              <span className="badge-88x31 bg-[#2c2119] text-[#f4ead2]">
                <span>V2.0</span>
                <span className="text-[#4a8fe7]">Y2K MODE</span>
              </span>
            </div>
          </div>
        </div>
      </div>

            <section className="card-lace tape-corners">
              <div className="header-crimson px-3 py-1.5 text-sm font-bold tracking-wide">share something with the club</div>
              <form action={createPost} className="p-4 space-y-2.5 text-xs">
                <textarea
                  name="content"
                  rows={3}
                  required
                  maxLength={1000}
                  placeholder="What's on your mind? Drop an update, thought, or poem..."
                  className="bg-[#fffdf7] text-[#2c2119] border border-[#8c7355] rounded focus:border-[#5c1922] focus:outline-none w-full border border-[#26201a] bg-[#fbf8f1] p-2.5 text-sm leading-relaxed"
                />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-[#5e5548]">visible to approved members only</span>
                  <button type="submit" className="btn-vintage rounded px-3.5 py-1.5 text-xs font-bold retro-btn font-bold px-4 py-1.5 text-xs">
                    post update
                  </button>
                </div>
              </form>
            </section>

            <section className="card-lace tape-corners">
              <div className="header-crimson px-3 py-1.5 text-sm font-bold tracking-wide">activity feed</div>
              <div className="p-4 space-y-3 text-sm">
                {!posts?.length ? (
                  <div className="text-center py-6 text-xs text-[#5e5548] space-y-1">
                    <p className="font-bold">it&apos;s quiet in here...</p>
                    <p>write the first post above to kick things off.</p>
                  </div>
                ) : (
                  posts.map((p) => {
                    const author = p.profiles as { display_name?: string; username?: string } | null;
                    return (
                      <article key={p.id} className="border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs text-[#5e5548]">
                          <span>
                            <strong className="text-[#26201a]">{author?.display_name || 'member'}</strong>
                            {author?.username ? ` @${author.username}` : ''}
                          </span>
                          <span className="text-[11px]">{formatTime(p.created_at)}</span>
                        </div>
                        <p className="whitespace-pre-wrap text-[#26201a] leading-relaxed">{p.content}</p>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          </main>

          <aside className="space-y-4">
            <LiveShoutbox initialShouts={(shouts ?? []) as never} />

            <section className="card-lace tape-corners">
              <div className="header-crimson px-3 py-1.5 text-sm font-bold tracking-wide">update log</div>
              <div className="card-graph p-3.5 text-xs space-y-1.5 min-h-28">
                {!updates?.length ? (
                  <p className="text-[#5e5548]">01. Vault initialized.</p>
                ) : (
                  updates.map((u) => <p key={u.id}>• {u.entry}</p>)
                )}
              </div>
            </section>
          </aside>
        </div>

        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-[#d6cec0] border-t border-[#26201a] grid grid-cols-4 gap-1.5 p-2 z-40">
          <Link href="/" className="retro-btn text-center text-xs py-2 font-bold">home</Link>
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
