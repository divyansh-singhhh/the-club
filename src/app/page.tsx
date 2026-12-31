import { Sparkles } from 'lucide-react';
import Image from 'next/image';
import { ClubIcon } from '@/components/ClubIcon';
export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { createPost, signOutAction } from '@/app/actions';
import LiveShoutbox from '@/components/LiveShoutbox';
import WebDeckPlayer from '@/components/WebDeckPlayer';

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
    <div className="vault-backdrop min-h-screen py-0 lg:py-7 px-0 lg:px-5">
      <div className="max-w-[1340px] mx-auto card-lace lace-edge overflow-hidden chrome-bevel">
        {/* Hazard / Chromatic Tape Bar */}
        <div className="tape-strip" aria-hidden="true" />

        {/* Command Strip */}
        <div className="border-b-2 border-[#2c2119] bg-[#121624] text-[#e6ecf5] px-4 py-2 flex flex-wrap items-center justify-between gap-3 font-mono text-[10px] uppercase tracking-[0.22em]">
          <div className="flex items-center gap-2 text-[#f26ca7]">
            <ClubIcon name="live" className="h-3.5 w-3.5 animate-pulse" />
            <span>signal.locked</span>
            <span className="hidden sm:inline text-[#7b88a8]">{'//'}</span>
            <span className="hidden sm:inline text-[#4a8fe7]">node.01</span>
          </div>
          <div className="marquee-track max-w-[460px] hidden md:block text-[#d8ccb4]">
            <span>
              THE-CLUB {'//'} 15-SEAT PRIVATE LEDGER {'//'} IST ASIA-KOLKATA {'//'} LIVE SHOUTS PURGED EVERY 24H {'//'} NO EXPORTS {'//'}&nbsp;
            </span>
            <span>
              THE-CLUB {'//'} 15-SEAT PRIVATE LEDGER {'//'} IST ASIA-KOLKATA {'//'} LIVE SHOUTS PURGED EVERY 24H {'//'} NO EXPORTS {'//'}&nbsp;
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className="border border-[#4a8fe7]/60 bg-[#1a243d] px-2 py-0.5 text-[#4a8fe7]">
              {slots}/15
            </span>
          </div>
        </div>

        {/* Loud Masthead */}
        <header className="relative border-b-2 border-[#2c2119] bg-[linear-gradient(120deg,#efe5d1_0%,#d8c8ad_48%,#c4b093_100%)] px-5 sm:px-8 py-5 flex flex-wrap items-center justify-between gap-5 overflow-hidden">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full border-4 border-dashed border-[#5c1922]/20" />
          <div className="pointer-events-none absolute left-1/3 bottom-0 h-1 w-40 bg-gradient-to-r from-[#4a8fe7] via-[#f26ca7] to-transparent opacity-70" />

          <div className="relative flex items-center gap-4">
            <div className="relative flex h-16 w-16 shrink-0 items-center justify-center border-2 border-[#2c2119] bg-[#5c1922] text-[#f4ead2] shadow-[4px_4px_0_#2c2119,-3px_-3px_0_#4a8fe7] -rotate-3">
              <span className="font-gothic text-4xl leading-none">tc</span>
              <span className="sticker-tag absolute -bottom-2 -right-2 px-1 py-0.2 font-mono text-[8px] font-black text-[#2c2119] rotate-6">
                24/7
              </span>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-gothic text-5xl sm:text-6xl leading-none tracking-wide text-[#2c2119] drop-shadow-[2px_2px_0_#fffdf8]">
                  the-club
                </h1>
                <span className="sticker-tag inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[9px] font-black uppercase tracking-widest text-[#2c2119] rotate-2">
                  <ClubIcon name="stamp" className="h-3 w-3 text-[#5c1922]" />
                  vol.01
                </span>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-mono">
                <span className="bg-[#2c2119] text-[#f4ead2] px-2 py-0.5">OPERATOR</span>
                <strong className="border border-[#2c2119] bg-[#fffdf8] px-2 py-0.5 text-[#2c2119] shadow-[2px_2px_0_#2c2119]">
                  {profile.display_name}
                </strong>
                <span className="text-[#5c1922] font-bold">@{profile.username}</span>
              </div>
            </div>
          </div>

          <div className="relative flex flex-wrap items-center gap-2.5">
            <div className="border-2 border-[#2c2119] bg-[#131a2e] text-[#e6ecf5] px-4 py-2 font-mono text-xs tracking-widest shadow-[4px_4px_0_#f26ca7] flex items-center gap-2">
              <ClubIcon name="members" className="h-4 w-4 text-[#4a8fe7]" />
              <span>{slots} / 15 SEATS</span>
            </div>
          </div>
        </header>

        {/* 3-Column Deck */}
        <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr_320px] gap-5 p-4 sm:p-6 pb-24 lg:pb-7 bg-[linear-gradient(180deg,rgba(244,234,210,0.68)_0%,rgba(214,199,171,0.78)_100%)]">
          {/* Left Rail */}
          <aside className="space-y-5">
            <div className="card-lace border-2 border-[#2c2119] shadow-[4px_4px_0_#2c2119]">
              <div className="header-crimson px-3.5 py-2 text-[11px] font-black uppercase tracking-[0.22em] font-mono flex items-center justify-between border-b-2 border-[#2c2119]">
                <span className="flex items-center gap-1.5">
                  <ClubIcon name="terminal" className="h-3.5 w-3.5" />
                  index.exe
                </span>
                <span className="bg-[#121624] text-[#4a8fe7] px-1.5 py-0.5 text-[9px]">DIR</span>
              </div>
              <nav className="p-2.5 flex flex-wrap lg:flex-col gap-2 text-xs font-mono">
                <Link
                  href="/"
                  className="flex items-center justify-between border-2 border-[#2c2119] bg-[#5c1922] text-[#f4ead2] px-3 py-2 font-bold shadow-[3px_3px_0_#4a8fe7]"
                >
                  <span className="flex items-center gap-2">
                    <ClubIcon name="home" /> home
                  </span>
                  <span className="text-[10px] text-[#f26ca7]">01</span>
                </Link>
                <Link href="/gallery" className="rail-link-max flex items-center justify-between px-3 py-2 text-[#2c2119]">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="gallery" /> gallery
                  </span>
                  <span className="text-[10px] text-[#5c1922]">02</span>
                </Link>
                <Link href="/plans" className="rail-link-max flex items-center justify-between px-3 py-2 text-[#2c2119]">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="plans" /> plans &amp; polls
                  </span>
                  <span className="text-[10px] text-[#5c1922]">03</span>
                </Link>
                <Link href="/media" className="rail-link-max flex items-center justify-between px-3 py-2 text-[#2c2119]">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="media" /> music &amp; recs
                  </span>
                  <span className="text-[10px] text-[#5c1922]">04</span>
                </Link>
                <Link href="/members" className="rail-link-max flex items-center justify-between px-3 py-2 text-[#2c2119]">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="members" /> members
                  </span>
                  <span className="text-[10px] text-[#5c1922]">05</span>
                </Link>
                <Link
                  href="/tarot"
                  className="rail-link-max flex items-center gap-2 px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#2c2119]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#f26ca7]" />
                  <span>tarot</span>
                </Link>
                <Link href="/settings" className="rail-link-max flex items-center justify-between px-3 py-2 text-[#2c2119]">
                  <span className="flex items-center gap-2">
                    <ClubIcon name="settings" /> settings
                  </span>
                  <span className="text-[10px] text-[#5c1922]">07</span>
                </Link>
                {profile.role === 'admin' && (
                  <Link
                    href="/admin"
                    className="flex items-center justify-between border-2 border-[#2c2119] bg-[#f26ca7]/25 px-3 py-2 font-bold text-[#5c1922] shadow-[2px_2px_0_#2c2119] hover:bg-[#f26ca7]/40"
                  >
                    <span className="flex items-center gap-2">
                      <ClubIcon name="admin" /> admin desk
                    </span>
                    <span className="text-[10px]">SYS</span>
                  </Link>
                )}
              </nav>
            </div>

            <div className="shadow-[4px_4px_0_#2c2119,7px_7px_0_rgba(74,143,231,0.3)]">
              <WebDeckPlayer />
            </div>

            <div className="border-2 border-[#2c2119] bg-[#131a2e] text-[#e6ecf5] p-3.5 font-mono text-[10px] space-y-2 shadow-[4px_4px_0_#5c1922]">
              <div className="flex items-center justify-between border-b border-[#23304f] pb-1.5 text-[#f26ca7] font-bold uppercase tracking-widest">
                <span className="inline-flex items-center gap-1.5">
                  <ClubIcon name="bookmark" className="h-3 w-3" />
                  protocol.txt
                </span>
                <span className="text-[#4a8fe7]">LOCKED</span>
              </div>
              <p className="leading-relaxed text-[#b8c4dc]">
                Zero leaks. Zero screenshots. Raw dispatches, verses, and late-night coordinates only.
              </p>
            </div>

            <form action={signOutAction}>
              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 border-2 border-[#2c2119] bg-[#e6dcc6] py-2.5 text-xs font-mono font-black uppercase tracking-widest text-[#5c1922] shadow-[4px_4px_0_#2c2119] hover:bg-[#5c1922] hover:text-[#f4ead2] transition-colors"
              >
                <ClubIcon name="logout" />
                disconnect
              </button>
            </form>
          </aside>

          {/* Center Column */}
          <main className="space-y-5 min-w-0">
            <section className="card-lace border-2 border-[#2c2119] shadow-[5px_5px_0_#2c2119]">
              <div className="header-crimson px-4 py-2 text-[11px] font-black uppercase tracking-[0.22em] font-mono flex items-center justify-between border-b-2 border-[#2c2119]">
                <span className="flex items-center gap-2">
                  <ClubIcon name="post" className="h-3.5 w-3.5" />
                  dispatch.compose
                </span>
                <span className="sticker-tag px-1.5 py-0.5 text-[9px] text-[#2c2119]">
                  LIVE WALL
                </span>
              </div>
              <form action={createPost} className="p-4 sm:p-5 space-y-3.5 bg-[#f6f0e2]">
                <div className="flex items-start gap-3">
                  <div className="hidden sm:flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden border-2 border-[#2c2119] bg-[#131a2e] font-mono text-sm font-bold text-[#f4ead2] shadow-[3px_3px_0_#f26ca7]">
                    {(profile as { avatar_url?: string | null }).avatar_url ? (
                      <Image
                        src={(profile as { avatar_url?: string | null }).avatar_url!}
                        alt={profile.display_name}
                        width={48}
                        height={48}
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
                    placeholder="Drop a dispatch, poem, link-free confession, or proof of life..."
                    className="w-full border-2 border-[#2c2119] bg-[#fffdf8] p-3 text-sm text-[#2c2119] leading-relaxed placeholder:text-[#8c7e6f] focus:border-[#4a8fe7] focus:outline-none shadow-[inset_2px_2px_0_rgba(44,33,25,0.12)]"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-mono text-[#5c1922] font-bold flex items-center gap-1.5">
                    <ClubIcon name="shield" className="h-3.5 w-3.5 text-[#4a8fe7]" />
                    {slots}/15 clearance required
                  </span>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-2 border-2 border-[#2c2119] bg-[#5c1922] px-5 py-2 text-xs font-black font-mono uppercase tracking-widest text-[#f4ead2] shadow-[3px_3px_0_#2c2119,5px_5px_0_#4a8fe7] hover:bg-[#75222d] active:translate-x-[1px] active:translate-y-[1px] transition-all"
                  >
                    <ClubIcon name="send" className="h-3.5 w-3.5" />
                    transmit
                  </button>
                </div>
              </form>
            </section>

            <section className="card-lace border-2 border-[#2c2119] shadow-[5px_5px_0_#2c2119]">
              <div className="header-crimson px-4 py-2 text-[11px] font-black uppercase tracking-[0.22em] font-mono flex items-center justify-between border-b-2 border-[#2c2119]">
                <span className="flex items-center gap-2">
                  <ClubIcon name="log" className="h-3.5 w-3.5" />
                  wall.stream
                </span>
                <span className="border border-[#f26ca7] bg-[#131a2e] text-[#e6ecf5] px-2 py-0.5 text-[10px]">
                  {posts?.length ?? 0} ENTRIES
                </span>
              </div>
              <div className="p-4 sm:p-5 space-y-4 card-graph">
                {!posts?.length ? (
                  <div className="border-2 border-dashed border-[#5c1922] bg-[#fffdf8] py-12 px-4 text-center space-y-2 shadow-[4px_4px_0_#2c2119]">
                    <ClubIcon name="spark" className="h-6 w-6 mx-auto text-[#f26ca7]" />
                    <p className="font-gothic text-3xl text-[#2c2119]">dead air on the wall...</p>
                    <p className="text-xs font-mono text-[#6e6152]">
                      transmit the opening note above.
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
                        className="feed-card-max p-4 sm:p-5 space-y-3"
                      >
                        <div className="flex items-center justify-between gap-2 border-b-2 border-dotted border-[#8c7355]/50 pb-2.5">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden border-2 border-[#2c2119] bg-[#131a2e] font-mono text-xs font-bold text-[#f4ead2] shadow-[2px_2px_0_#4a8fe7]">
                              {author?.avatar_url ? (
                                <Image
                                  src={author.avatar_url}
                                  alt={name}
                                  width={40}
                                  height={40}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                initial
                              )}
                            </div>
                            <div className="min-w-0 truncate">
                              <p className="text-xs font-black uppercase tracking-wide text-[#2c2119]">
                                {name}
                              </p>
                              {author?.username && (
                                <p className="font-mono text-[10px] text-[#5c1922]">
                                  @{author.username}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="shrink-0 flex items-center gap-2 font-mono text-[10px]">
                            <span className="border border-[#2c2119] bg-[#131a2e] px-1.5 py-0.5 text-[#f26ca7] font-bold">
                              NO.{String((posts.length ?? 0) - idx).padStart(2, '0')}
                            </span>
                            <span className="inline-flex items-center gap-1 border border-[#8c7355] bg-[#efe5cf] px-1.5 py-0.5 text-[#2c2119]">
                              <ClubIcon name="clock" className="h-3 w-3" />
                              {formatTime(p.created_at)}
                            </span>
                          </div>
                        </div>
                        <p className="whitespace-pre-wrap text-[15px] text-[#1c1510] leading-relaxed">
                          {p.content}
                        </p>
                      </article>
                    );
                  })
                )}
              </div>
            </section>
          </main>

          {/* Right Rail */}
          <aside className="space-y-5">
            <div className="border-2 border-[#2c2119] shadow-[4px_4px_0_#2c2119,7px_7px_0_rgba(242,108,167,0.28)]">
              <LiveShoutbox initialShouts={(shouts ?? []) as never} />
            </div>

            <section className="card-lace border-2 border-[#2c2119] shadow-[4px_4px_0_#2c2119]">
              <div className="header-crimson px-3.5 py-2 text-[11px] font-black uppercase tracking-[0.22em] font-mono flex items-center justify-between border-b-2 border-[#2c2119]">
                <span className="flex items-center gap-1.5">
                  <ClubIcon name="log" className="h-3.5 w-3.5" />
                  patch.log
                </span>
                <span className="text-[#f4ead2]/80">IST</span>
              </div>
              <div className="card-graph p-3.5 font-mono text-[11px] space-y-2.5 min-h-36 text-[#2c2119]">
                {!updates?.length ? (
                  <p className="text-[#5e5548]">01. Vault initialized.</p>
                ) : (
                  updates.map((u, i) => (
                    <p key={u.id} className="leading-snug border-b border-dotted border-[#8c7355]/50 pb-1.5 last:border-b-0 last:pb-0">
                      <span className="inline-block border border-[#2c2119] bg-[#131a2e] text-[#4a8fe7] px-1 mr-1.5 text-[10px] font-bold">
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

        {/* Mobile Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-[#121624] border-t-2 border-[#2c2119] grid grid-cols-4 gap-1.5 p-2 z-40">
          <Link href="/" className="flex items-center justify-center gap-1 border border-[#f26ca7] bg-[#5c1922] text-[#f4ead2] text-xs py-2 font-bold font-mono">
            <ClubIcon name="home" className="h-3.5 w-3.5" /> home
          </Link>
          <Link href="/gallery" className="rail-link-max flex items-center justify-center gap-1 text-xs py-2 font-mono">
            <ClubIcon name="gallery" className="h-3.5 w-3.5" /> photos
          </Link>
          <Link href="/plans" className="rail-link-max flex items-center justify-center gap-1 text-xs py-2 font-mono">
            <ClubIcon name="plans" className="h-3.5 w-3.5" /> plans
          </Link>
          <Link href={profile.role === 'admin' ? '/admin' : '/settings'} className="rail-link-max flex items-center justify-center gap-1 text-xs py-2 font-mono">
            <ClubIcon name={profile.role === 'admin' ? 'admin' : 'settings'} className="h-3.5 w-3.5" />
            {profile.role === 'admin' ? 'admin' : 'shrine'}
          </Link>
        </nav>

        <div className="tape-strip border-t-2 border-b-0 border-[#2c2119]" aria-hidden="true" />
      </div>
    </div>
  );
}
