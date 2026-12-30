export const instant = false;

import Link from 'next/link';
import { MessageCircle, Trash2 } from 'lucide-react';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { createPost, deletePost } from '@/app/actions';
import ClubShell from '@/components/ClubShell';
import LiveShoutbox, { type ShoutItem } from '@/components/LiveShoutbox';

function formatTime(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('en-IN', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();

  const [{ count: memberCount }, { data: shouts }, { data: updates }, { data: posts }] =
    await Promise.all([
      supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
      supabase
        .from('shouts')
        .select('id, author_id, message, created_at, profiles(display_name, username)')
        .order('created_at', { ascending: false })
        .limit(30),
      supabase
        .from('update_logs')
        .select('id, entry, created_at')
        .order('created_at', { ascending: false })
        .limit(8),
      supabase
        .from('posts')
        .select('id, author_id, content, created_at, profiles(display_name, username)')
        .order('created_at', { ascending: false })
        .limit(25),
    ]);

  const initialShouts: ShoutItem[] = (shouts ?? []).map((s) => {
    const author = s.profiles as { display_name?: string } | null;
    return {
      id: s.id,
      author_id: s.author_id,
      message: s.message,
      created_at: s.created_at,
      author_name: author?.display_name || 'member',
    };
  });

  const rightRail = (
    <>
      <LiveShoutbox
        initialShouts={initialShouts}
        currentUserId={profile.id}
        currentDisplayName={profile.display_name}
        isAdmin={profile.role === 'admin'}
      />

      <section className="retro-window">
        <div className="retro-titlebar">update log</div>
        <div className="graph-paper p-3.5 text-xs space-y-1.5 min-h-28">
          {!updates?.length ? (
            <p className="club-muted">01. Vault initialized.</p>
          ) : (
            updates.map((u) => <p key={u.id}>• {u.entry}</p>)
          )}
        </div>
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">quick chat</div>
        <div className="p-3 text-xs space-y-2 bg-[#fbf8f1]">
          <p className="club-muted leading-relaxed">
            Private DMs, group chats, live typing indicators, photos, and music cards live in Messages.
          </p>
          <Link
            href="/messages"
            className="retro-btn w-full py-1.5 font-bold inline-flex items-center justify-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" /> open messages
          </Link>
        </div>
      </section>
    </>
  );

  return (
    <ClubShell
      profile={profile}
      title="the-club"
      activePath="/"
      memberCount={memberCount}
      rightRail={rightRail}
    >
      {params.error && (
        <div className="border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 rounded text-xs">
          {params.error}
        </div>
      )}

      <section className="retro-window">
        <div className="retro-titlebar">share something with the club</div>
        <form action={createPost} className="p-4 space-y-2.5 text-xs bg-[#fbf8f1]">
          <textarea
            name="content"
            rows={3}
            required
            maxLength={1000}
            placeholder="What's on your mind? Drop an update, thought, or poem..."
            className="w-full border border-[#26201a] bg-[#fffdf8] p-2.5 text-sm leading-relaxed"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] club-muted">visible to approved members only</span>
            <button type="submit" className="retro-btn font-bold px-4 py-1.5 text-xs">
              post update
            </button>
          </div>
        </form>
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">activity feed</div>
        <div className="p-4 space-y-3 text-sm bg-[#f4efe4]">
          {!posts?.length ? (
            <div className="text-center py-6 text-xs club-muted space-y-1">
              <p className="font-bold">it&apos;s quiet in here...</p>
              <p>write the first post above to kick things off.</p>
            </div>
          ) : (
            posts.map((p) => {
              const author = p.profiles as { display_name?: string; username?: string } | null;
              const canDelete = p.author_id === profile.id || profile.role === 'admin';
              return (
                <article
                  key={p.id}
                  className="group border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs club-muted">
                    <span>
                      {author?.username ? (
                        <Link
                          href={`/members/${author.username}`}
                          className="font-bold hover:underline"
                        >
                          {author.display_name || 'member'}
                        </Link>
                      ) : (
                        <strong className="font-bold">{author?.display_name || 'member'}</strong>
                      )}
                      {author?.username ? ` @${author.username}` : ''}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-[11px]">{formatTime(p.created_at)}</span>
                      {canDelete && (
                        <form action={deletePost}>
                          <input type="hidden" name="id" value={p.id} />
                          <button
                            type="submit"
                            aria-label="Delete post"
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-0.5 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </form>
                      )}
                    </div>
                  </div>
                  <p className="whitespace-pre-wrap leading-relaxed">{p.content}</p>
                </article>
              );
            })
          )}
        </div>
      </section>
    </ClubShell>
  );
}
