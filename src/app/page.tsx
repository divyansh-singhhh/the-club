import { ClubIcon } from '@/components/ClubIcon';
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
    <div className="min-h-screen py-0 lg:py-8 px-0 lg:px-5 bg-[radial-gradient(#3a2c22_1px,transparent_1px)] [background-size:18px_18px]">
      <div className="max-w-[1300px] mx-auto card-lace lace-edge overflow-hidden border-2 border-[#2c2119] shadow-[0_18px_50px_rgba(12,8,6,0.65)]">
        {/* Top Y2K Status Ribbon / CRT Ticker */}
        <div className="border-b-2 border-[#2c2119] bg-[#16110e] text-[#f4ead2] px-4 py-1.5 flex items-center justify-between gap-4 font-mono text-[10px] uppercase tracking-[0.2em]">
          <div className="flex items-center gap-2 shrink-0 text-[#f26ca7]">
            <ClubIcon name="live" className="h-3 w-3 animate-pulse" />
            <span>vault.online</span>
          </div>
          <div className="truncate text-[#d8ccb4] hidden sm:block">
            THE-CLUB ARCHIVE // INVITE-ONLY // EST. 2026 // 15 SEATS MAX // IST (ASIA/KOLKATA)
          </div>
          <div className="flex items-center gap-1.5 shrink-0 text-[#4a8fe7]">
            <ClubIcon name="shield" className="h-3 w-3" />
            <span>{slots}/15 active</span>
          </div>
        </div>

        {/* Maximalist Gothic Banner Header */}
        <header className="relative border-b-2 border-[#2c2119] bg-[linear-gradient(135deg,#e8dec8_0%,#d4c7af_55%,#c7b698_100%)] px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-5 overflow-hidden">
          {/* Decorative corner frame lines */}
          <div className="pointer-events-none absolute inset-2 border border-dashed border-[#5c1922]/30" />

          <div className="relative flex items-center gap-4">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center border-2 border-[#2c2119] bg-[#5c1922] text-[#f4ead2] shadow-[4px_4px_0_#2c2119] -rotate-2">
              <span className="font-gothic text-3xl leading-none">tc</span>
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-gothic text-4xl sm:text-6xl leading-none tracking-wide text-[#2c2119] drop-shadow-[1px_1px_0_#fffdf8]">
                  the-club
                </h1>
                <span className="hidden md:inline-flex items-center gap-1 border border-[#2c2119] bg-[#2c2119] text-[#f4ead2] px-2 py-0.5 font-mono text-[9px] uppercase tracking-widest -rotate-1">
                  <ClubIcon name="stamp" className="h-2.5 w-2.5 text-[#f26ca7]" />
                  issue no. 01
                </span>
              </div>
              <p className="mt-1.5 flex items-center gap-2 text-xs text-[#4f4235] font-mono">
                <span>signed in as</span>
                <strong className="bg-[#fffdf8] border border-[#8c7355] px-1.5 py-0.5 text-[#2c2119]">
                  {profile.display_name}
                </strong>
                <span className="opacity-75">@{profile.username}</span>
              </p>
            </div>
          </div>

          <div className="relative flex items-center gap-3">
            <div className="border-2 border-[#2c2119] bg-[#1a1512] text-[#f4ead2] px-4 py-2 font-mono text-xs tracking-widest shadow-[4px_4px_0_#5c1922] flex items-center gap-2">
              <ClubIcon name="users" className="h-3.5 w-3.5 text-[#4a8fe7]" />
              <span>{slots} / 15 MEMBERS</span>
            </div>
          </div>
        </header>

        {/* Main 3-Column Scrapbook Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-[245px_1fr_310px] gap-5 p-4 sm:p-6 pb-24 lg:pb-7 bg-[linear-gradient(180deg,rgba(244,234,210,0.45)_0%,rgba(220,206,180,0.55)_100%)]">
          {/* LEFT RAIL: Directory + WebDeck + Club Stamp */}
          <aside className="space-y-5">
            <div className="card-lace border-2 border-[#2c2119] shadow-[4px_4px_0_#2c2119]">
              <div className="header-crimson px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.2em] font-mono flex items-center justify-between border-b border-[#2c2119]">
                <span className="flex items-center gap-1.5">
                  <ClubIcon name="terminal" className="h-3.5 w-3.5" />
                  directory
                </span>
                <span className="opacity-75">07</span>
              </div>
              <nav className="p-2.5 flex flex-wrap lg:flex-col gap-1.5 text-xs font-mono">
                <Link
                  href="/"
                  className="flex items-center justify-between border-2 border-[#2c2119] bg-[#5c1922] text-[#f4ead2] px-3 py-2 font-bold shadow-[2px_2px_0_#2c2119]"
                >
                  <span className="flex items-center gap-2">
                    <ClubIcon name="home" /> home
                  </span>
                  <span className="text-[10px] opacity-80">01</span>
                </Link>
                <Link href="/gallery" className="retro-btn flex items-center justify-between px-3 py-2 hover:bg-[#efe5cf] hover:translate-x-0.5 transition-transform">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="gallery" /> gallery
                  </span>
                  <span className="text-[10px] text-[#7a6d5d]">02</span>
                </Link>
                <Link href="/plans" className="retro-btn flex items-center justify-between px-3 py-2 hover:bg-[#efe5cf] hover:translate-x-0.5 transition-transform">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="plans" /> plans &amp; polls
                  </span>
                  <span className="text-[10px] text-[#7a6d5d]">03</span>
                </Link>
                <Link href="/media" className="retro-btn flex items-center justify-between px-3 py-2 hover:bg-[#efe5cf] hover:translate-x-0.5 transition-transform">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="media" /> music &amp; recs
                  </span>
                  <span className="text-[10px] text-[#7a6d5d]">04</span>
                </Link>
                <Link href="/members" className="retro-btn flex items-center justify-between px-3 py-2 hover:bg-[#efe5cf] hover:translate-x-0.5 transition-transform">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="members" /> members
                  </span>
                  <span className="text-[10px] text-[#7a6d5d]">05</span>
                </Link>
                <Link href="/guestbook" className="retro-btn flex items-center justify-between px-3 py-2 hover:bg-[#efe5cf] hover:translate-x-0.5 transition-transform">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="guestbook" /> guestbook
                  </span>
                  <span className="text-[10px] text-[#7a6d5d]">06</span>
                </Link>
                <Link href="/settings" className="retro-btn flex items-center justify-between px-3 py-2 hover:bg-[#efe5cf] hover:translate-x-0.5 transition-transform">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="settings" /> settings
                  </span>
                  <span className="text-[10px] text-[#7a6d5d]">07</span>
                </Link>
                {profile.role === 'admin' && (
                  <Link
                    href="/admin"
                    className="retro-btn flex items-center justify-between border-[#5c1922] bg-[#f8ece8] px-3 py-2 font-bold text-[#7a1212] hover:bg-[#f2dfd9] hover:translate-x-0.5 transition-transform"
                  >
                    <span className="flex items-center gap-2">
                      <ClubIcon name="admin" /> admin desk
                    </span>
                    <span className="text-[10px]">*</span>
                  </Link>
                )}
              </nav>
            </div>

            <div className="shadow-[4px_4px_0_#2c2119]">
              <WebDeckPlayer />
            </div>

            {/* Zine Stamp Plaque */}
            <div className="border-2 border-dashed border-[#5c1922] bg-[#fbf6ea] p-3 font-mono text-[10px] text-[#4f4235] space-y-1.5 shadow-[3px_3px_0_rgba(92,25,34,0.2)]">
              <div className="flex items-center gap-1.5 font-bold uppercase tracking-widest text-[#5c1922]">
                <ClubIcon name="bookmark" className="h-3 w-3" />
                house rules
              </div>
              <p className="leading-snug">
                No outsiders. No screenshots. Drop poems, late-night thoughts, and raw updates only.
              </p>
            </div>

            <form action={signOutAction}>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 border-2 border-[#2c2119] bg-[#e6dcc6] py-2 text-xs font-mono font-bold uppercase tracking-widest text-[#5c1922] shadow-[3px_3px_0_#2c2119] hover:bg-[#5c1922] hover:text-[#f4ead2] transition-colors"
              >
                <ClubIcon name="logout" />
                log out
              </button>
            </form>
          </aside>

          {/* CENTER COLUMN: Tactile Composer + Scrapbook Wall Feed */}
          <main className="space-y-5 min-w-0">
            <section className="card-lace border-2 border-[#2c2119] shadow-[4px_4px_0_#2c2119]">
              <div className="header-crimson px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] font-mono flex items-center justify-between border-b border-[#2c2119]">
                <span className="flex items-center gap-2">
                  <ClubIcon name="post" className="h-3.5 w-3.5" />
                  pin a note to the wall
                </span>
                <span className="opacity-75 flex items-center gap-1">
                  <ClubIcon name="spark" className="h-3 w-3" />
                  private
                </span>
              </div>
              <form action={createPost} className="p-4 space-y-3 bg-[#f6f1e6]">
                <div className="flex items-start gap-3">
                  <div className="hidden sm:flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border-2 border-[#2c2119] bg-[#e6dfd1] font-mono text-sm font-bold text-[#5c1922] shadow-[2px_2px_0_#2c2119]">
                    {(profile as { avatar_url?: string | null }).avatar_url ? (
                      <img
                        src={(profile as { avatar_url?: string | null }).avatar_url!}
                        alt={profile.display_name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      profile.display_name.charAt(0).toUpperCase()
                    )}
                  </div>
                  <textarea
                    name="content"
                    rows={3}
                    required
                    maxLength={1000}
                    placeholder="Write an update, thought, poem, or complaint for the club..."
                    className="w-full border-2 border-[#2c2119] bg-[#fffdf8] p-3 text-sm text-[#2c2119] leading-relaxed placeholder:text-[#8c7e6f] focus:border-[#5c1922] focus:outline-none shadow-inner"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] font-mono text-[#6e6152] flex items-center gap-1.5">
                    <ClubIcon name="shield" className="h-3 w-3 text-[#5c1922]" />
                    visible only to approved members
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 border-2 border-[#2c2119] bg-[#5c1922] px-5 py-1.5 text-xs font-bold font-mono uppercase tracking-widest text-[#f4ead2] shadow-[3px_3px_0_#2c2119] hover:bg-[#75222d] active:translate-x-[1px] active:translate-y-[1px] active:shadow-none transition-all"
                  >
                    <ClubIcon name="send" className="h-3.5 w-3.5" />
                    post note
                  </button>
                </div>
              </form>
            </section>

            <section className="card-lace border-2 border-[#2c2119] shadow-[4px_4px_0_#2c2119]">
              <div className="header-crimson px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] font-mono flex items-center justify-between border-b border-[#2c2119]">
                <span className="flex items-center gap-2">
                  <ClubIcon name="log" className="h-3.5 w-3.5" />
                  wall feed
                </span>
                <span className="bg-[#1a1512] text-[#f4ead2] px-2 py-0.5 text-[10px]">
                  {posts?.length ?? 0} entries
                </span>
              </div>
              <div className="p-4 sm:p-5 space-y-4 bg-[linear-gradient(to_right,rgba(140,115,85,0.12)_1px,transparent_1px),linear-gradient(to_bottom,rgba(140,115,85,0.12)_1px,transparent_1px)] [background-size:20px_20px] bg-[#f1e9d8]">
                {!posts?.length ? (
                  <div className="border-2 border-dashed border-[#8c7355] bg-[#fbf8f1] py-12 px-4 text-center space-y-2 shadow-[3px_3px_0_rgba(44,33,25,0.12)]">
                    <ClubIcon name="guestbook" className="h-6 w-6 mx-auto text-[#5c1922]" />
                    <p className="font-gothic text-3xl text-[#2c2119]">dead quiet in here...</p>
                    <p className="text-xs font-mono text-[#6e6152]">
                      pin the first note above to wake up the wall.
                    </p>
                  </div>
                ) : (
                  posts.map((p, idx) => {
                    const author = p.profiles as {
                      display_name?: string;
                      username?: string;
                      avatar_url?: string | null;
                    } | null;
                    const name = author?.display_name || 'member';
                    const initial = name.charAt(0).toUpperCase();
                    return (
                      <article
                        key={p.id}
                        className="relative border-2 border-[#2c2119] bg-[#fffdf8] p-4 sm:p-5 space-y-3 shadow-[4px_4px_0_rgba(44,33,25,0.22)]"
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#bba98e] pb-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden border-2 border-[#2c2119] bg-[#e6dfd1] font-mono text-xs font-bold text-[#5c1922] shadow-[2px_2px_0_#2c2119]">
                              {author?.avatar_url ? (
                                <img
                                  src={author.avatar_url}
                                  alt={name}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                initial
                              )}
                            </div>
                            <div className="min-w-0 truncate">
                              <p className="text-xs font-bold text-[#2c2119] leading-tight">{name}</p>
                              {author?.username && (
                                <p className="font-mono text-[10px] text-[#7a6d5d]">
                                  @{author.username}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 flex items-center gap-2 font-mono text-[10px] text-[#6e6152]">
                            <span className="hidden sm:inline bg-[#efe5cf] border border-[#c9bba5] px-1.5 py-0.5 text-[#5c1922] font-bold">
                              #{String((posts.length ?? 0) - idx).padStart(2, '0')}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <ClubIcon name="clock" className="h-3 w-3" />
                              {formatTime(p.created_at)}
                            </span>
                          </div>
                        </div>
                        <p className="whitespace-pre-wrap text-[15px] text-[#261c15] leading-relaxed">
                          {p.content}
                        </p>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          </main>

          {/* RIGHT RAIL: Shoutbox + Numbered Changelog */}
          <aside className="space-y-5">
            <div className="border-2 border-[#2c2119] shadow-[4px_4px_0_#2c2119]">
              <LiveShoutbox initialShouts={(shouts ?? []) as never} />
            </div>

            <section className="card-lace border-2 border-[#2c2119] shadow-[4px_4px_0_#2c2119]">
              <div className="header-crimson px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.2em] font-mono flex items-center justify-between border-b border-[#2c2119]">
                <span className="flex items-center gap-1.5">
                  <ClubIcon name="log" className="h-3.5 w-3.5" />
                  update log
                </span>
                <span className="opacity-75">changelog</span>
              </div>
              <div className="card-graph p-3.5 font-mono text-[11px] space-y-2.5 min-h-36 text-[#2c2119]">
                {!updates?.length ? (
                  <p className="text-[#5e5548]">01. Vault initialized.</p>
                ) : (
                  updates.map((u, i) => (
                    <p key={u.id} className="leading-snug border-b border-dotted border-[#c9bba5] pb-1.5 last:border-b-0 last:pb-0">
                      <span className="inline-block bg-[#5c1922] text-[#f4ead2] px-1 mr-1.5 text-[10px] font-bold">
                        {String(i + 1).padStart(2, '0')}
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
          <Link href="/" className="flex items-center justify-center gap-1 border border-[#2c2119] bg-[#5c1922] text-[#f4ead2] text-xs py-2 font-bold font-mono">
            <ClubIcon name="home" className="h-3.5 w-3.5" /> home
          </Link>
          <Link href="/gallery" className="retro-btn flex items-center justify-center gap-1 text-xs py-2 font-mono">
            <ClubIcon name="gallery" className="h-3.5 w-3.5" /> photos
          </Link>
          <Link href="/plans" className="retro-btn flex items-center justify-center gap-1 text-xs py-2 font-mono">
            <ClubIcon name="plans" className="h-3.5 w-3.5" /> plans
          </Link>
          <Link href={profile.role === 'admin' ? '/admin' : '/settings'} className="retro-btn flex items-center justify-center gap-1 text-xs py-2 font-mono">
            <ClubIcon name={profile.role === 'admin' ? 'admin' : 'settings'} className="h-3.5 w-3.5" />
            {profile.role === 'admin' ? 'admin' : 'shrine'}
          </Link>
        </nav>
      </div>
    </div>
  );
}
