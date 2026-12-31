export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { createPost, signOutAction } from '@/app/actions';
import LiveShoutbox from '@/components/LiveShoutbox';
import WebDeckPlayer from '@/components/WebDeckPlayer';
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
      .select('id, message, created_at, profiles ( display_name, username, avatar_url )')
      .order('created_at', { ascending: false })
      .limit(25),
    supabase
      .from('update_logs')
      .select('id, entry, created_at')
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('posts')
      .select('id, content, created_at, profiles ( display_name, username, avatar_url )')
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  const slots = String(memberCount ?? 1).padStart(2, '0');

  return (
    <div className="min-h-screen py-0 lg:py-8 px-0 lg:px-6">
      <div className="max-w-[1260px] mx-auto card-lace lace-edge overflow-hidden shadow-[0_12px_40px_rgba(20,14,10,0.45)]">
        {/* Vintage Header Banner */}
        <header className="relative border-b-2 border-[#2c2119] bg-gradient-to-b from-[#e4dac5] to-[#d2c6b0] px-5 sm:px-7 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex h-12 w-12 items-center justify-center rounded-sm border-2 border-[#2c2119] bg-[#5c1922] text-[#f4ead2] font-gothic text-2xl shadow-[2px_2px_0_#2c2119]">
              tc
            </div>
            <div>
              <h1 className="font-gothic text-4xl sm:text-5xl leading-none tracking-wide text-[#2c2119]">
                the-club
              </h1>
              <p className="mt-1.5 text-xs text-[#57493c] font-mono">
                welcome back, <strong className="text-[#2c2119]">{profile.display_name}</strong>{' '}
                <span className="opacity-75">@{profile.username}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="border border-[#2c2119] bg-[#1a1512] text-[#f4ead2] px-3.5 py-1.5 rounded-sm font-mono text-xs tracking-widest shadow-[2px_2px_0_#2c2119]">
              <span className="text-[#f26ca7] mr-1.5">●</span>
              {slots} / 15 MEMBERS
            </div>
          </div>
        </header>

        {/* Main 3-Column Scrapbook Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[235px_1fr_300px] gap-5 p-4 sm:p-6 pb-24 lg:pb-6">
          {/* Left Rail: Directory + WebDeck */}
          <aside className="space-y-4">
            <div className="card-lace shadow-[3px_3px_0_rgba(44,33,25,0.18)]">
              <div className="header-crimson px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest font-mono">
                directory
              </div>
              <nav className="p-2.5 flex flex-wrap lg:flex-col gap-1.5 text-xs">
                <Link
                  href="/"
                  className="flex items-center gap-2 rounded-sm border border-[#5c1922] bg-[#5c1922] text-[#f4ead2] px-3 py-1.5 font-bold shadow-[1px_1px_0_#2c2119]"
                >
                  <span>🏠</span> home
                </Link>
                <Link href="/gallery" className="retro-btn flex items-center gap-2 text-left px-3 py-1.5 hover:translate-x-0.5 transition-transform">
                  <span>🖼️</span> gallery
                </Link>
                <Link href="/plans" className="retro-btn flex items-center gap-2 text-left px-3 py-1.5 hover:translate-x-0.5 transition-transform">
                  <span>📅</span> plans &amp; polls
                </Link>
                <Link href="/media" className="retro-btn flex items-center gap-2 text-left px-3 py-1.5 hover:translate-x-0.5 transition-transform">
                  <span>🎵</span> music &amp; recs
                </Link>
                <Link href="/members" className="retro-btn flex items-center gap-2 text-left px-3 py-1.5 hover:translate-x-0.5 transition-transform">
                  <span>👥</span> members
                </Link>
                <Link href="/guestbook" className="retro-btn flex items-center gap-2 text-left px-3 py-1.5 hover:translate-x-0.5 transition-transform">
                  <span>✍️</span> guestbook
                </Link>
                <Link href="/settings" className="retro-btn flex items-center gap-2 text-left px-3 py-1.5 hover:translate-x-0.5 transition-transform">
                  <span>⚙️</span> settings
                </Link>
                {profile.role === 'admin' && (
                  <Link
                    href="/admin"
                    className="retro-btn flex items-center gap-2 text-left font-bold text-[#7a1212] px-3 py-1.5 hover:translate-x-0.5 transition-transform"
                  >
                    <span>🔑</span> admin desk
                  </Link>
                )}
              </nav>
            </div>

            <WebDeckPlayer />

            <form action={signOutAction}>
              <button
                type="submit"
                className="retro-btn w-full py-2 text-xs font-mono uppercase tracking-wider text-[#5c1922] hover:bg-[#5c1922] hover:text-[#f4ead2] transition-colors"
              >
                log out
              </button>
            </form>
          </aside>

          {/* Center Column: Composer + Activity Feed */}
          <main className="space-y-5 min-w-0">
            <section className="card-lace shadow-[3px_3px_0_rgba(44,33,25,0.18)]">
              <div className="header-crimson px-4 py-1.5 text-xs font-bold uppercase tracking-widest font-mono flex items-center justify-between">
                <span>share a note</span>
                <span className="opacity-70">members only</span>
              </div>
              <form action={createPost} className="p-4 space-y-3 bg-[#f6f1e6]">
                <textarea
                  name="content"
                  rows={3}
                  required
                  maxLength={1000}
                  placeholder="Write an update, thought, or poem for the wall..."
                  className="w-full rounded-sm border border-[#8c7355] bg-[#fffdf8] p-3 text-sm text-[#2c2119] leading-relaxed placeholder:text-[#8c7e6f] focus:border-[#5c1922] focus:outline-none shadow-inner"
                />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#6e6152]">
                    {profile.display_name} • posting to wall
                  </span>
                  <button
                    type="submit"
                    className="rounded-sm border border-[#2c2119] bg-[#5c1922] px-4 py-1.5 text-xs font-bold font-mono uppercase tracking-wider text-[#f4ead2] shadow-[2px_2px_0_#2c2119] hover:bg-[#75222d] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                  >
                    post update
                  </button>
                </div>
              </form>
            </section>

            <section className="card-lace shadow-[3px_3px_0_rgba(44,33,25,0.18)]">
              <div className="header-crimson px-4 py-1.5 text-xs font-bold uppercase tracking-widest font-mono flex items-center justify-between">
                <span>activity feed</span>
                <span className="opacity-75">{posts?.length ?? 0} notes</span>
              </div>
              <div className="p-4 space-y-3.5 bg-[#efe7d6]">
                {!posts?.length ? (
                  <div className="border border-dashed border-[#8c7355] bg-[#fbf8f1] py-10 px-4 text-center space-y-1.5">
                    <p className="font-gothic text-2xl text-[#2c2119]">it&apos;s quiet in here...</p>
                    <p className="text-xs font-mono text-[#6e6152]">
                      drop the first note above to wake up the wall.
                    </p>
                  </div>
                ) : (
                  posts.map((p) => {
                    const author = p.profiles as { display_name?: string; username?: string; avatar_url?: string | null } | null;
                    const name = author?.display_name || 'member';
                    const initial = name.charAt(0).toUpperCase();
                    return (
                      <article
                        key={p.id}
                        className="border border-[#2c2119] bg-[#fffdf8] p-4 space-y-2.5 shadow-[2px_2px_0_rgba(44,33,25,0.16)]"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-dotted border-[#c9bba5] pb-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-sm border border-[#2c2119] bg-[#e6dfd1] font-mono text-xs font-bold text-[#5c1922]">{author?.avatar_url ? <img src={author.avatar_url} alt={name} className="h-full w-full object-cover" /> : initial}</div>
                            <div className="min-w-0 truncate text-xs">
                              <strong className="text-[#2c2119]">{name}</strong>
                              {author?.username && (
                                <span className="ml-1.5 font-mono text-[11px] text-[#7a6d5d]">
                                  @{author.username}
                                </span>
                              )}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-[#7a6d5d]">
                            {formatTime(p.created_at)}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap text-sm text-[#2c2119] leading-relaxed">
                          {p.content}
                        </p>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          </main>

          {/* Right Rail: Shoutbox + Update Log */}
          <aside className="space-y-4">
            <div className="shadow-[3px_3px_0_rgba(44,33,25,0.18)]">
              <LiveShoutbox initialShouts={(shouts ?? []) as never} />
            </div>

            <section className="card-lace shadow-[3px_3px_0_rgba(44,33,25,0.18)]">
              <div className="header-crimson px-3.5 py-1.5 text-xs font-bold uppercase tracking-widest font-mono">
                update log
              </div>
              <div className="card-graph p-3.5 font-mono text-[11px] space-y-2 min-h-32 text-[#2c2119]">
                {!updates?.length ? (
                  <p className="text-[#5e5548]">01. Vault initialized.</p>
                ) : (
                  updates.map((u, i) => (
                    <p key={u.id} className="leading-snug">
                      <span className="text-[#5c1922] font-bold mr-1.5">
                        {String(i + 1).padStart(2, '0')}.
                      </span>
                      {u.entry}
                    </p>
                  ))
                )}
              </div>
            </section>
          </aside>
        </div>

        {/* Mobile Bottom Nav */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-[#d6cec0] border-t-2 border-[#2c2119] grid grid-cols-4 gap-1.5 p-2 z-40">
          <Link href="/" className="border border-[#5c1922] bg-[#5c1922] text-[#f4ead2] text-center text-xs py-2 font-bold rounded-sm">
            home
          </Link>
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
