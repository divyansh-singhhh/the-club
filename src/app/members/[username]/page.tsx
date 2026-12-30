export const instant = false;

import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Settings, Shield } from 'lucide-react';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import ClubShell from '@/components/ClubShell';
import Avatar from '@/components/Avatar';
import MessageMemberButton from '@/components/MessageMemberButton';
import { formatRelativeLastSeen } from '@/lib/chat/helpers';

export default async function MemberShrinePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const { profile: viewer } = await requireApprovedMember();
  const supabase = await createClient();

  const { data: member } = await supabase
    .from('profiles')
    .select('id, username, display_name, role, bio, avatar_url, avatar_path, created_at')
    .eq('username', username.toLowerCase())
    .eq('status', 'approved')
    .maybeSingle();

  if (!member) {
    notFound();
  }

  const [
    { count: memberCount },
    { data: presence },
    { data: recentPosts },
    { data: recentMedia },
    { data: recentGallery },
  ] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
    supabase
      .from('user_presence')
      .select('last_seen_at')
      .eq('user_id', member.id)
      .maybeSingle(),
    supabase
      .from('posts')
      .select('id, content, created_at')
      .eq('author_id', member.id)
      .order('created_at', { ascending: false })
      .limit(10),
    supabase
      .from('media_items')
      .select('id, title, category, note')
      .eq('author_id', member.id)
      .order('created_at', { ascending: false })
      .limit(8),
    supabase
      .from('gallery_items')
      .select('id, image_url, storage_path, caption')
      .eq('author_id', member.id)
      .order('created_at', { ascending: false })
      .limit(6),
  ]);

  let signedAvatar: string | null = member.avatar_url ?? null;
  const memberAvatarPath = (member as { avatar_path?: string | null }).avatar_path;
  if (memberAvatarPath) {
    const { data: signed } = await supabase.storage
      .from('avatars')
      .createSignedUrl(memberAvatarPath, 900);
    if (signed?.signedUrl) signedAvatar = signed.signedUrl;
  }

  const galleryResolved = await Promise.all(
    (recentGallery ?? []).map(async (g) => {
      const storagePath = (g as { storage_path?: string | null }).storage_path;
      if (storagePath) {
        const { data: signed } = await supabase.storage
          .from('gallery-media')
          .createSignedUrl(storagePath, 900);
        return { ...g, src: signed?.signedUrl || null };
      }
      return { ...g, src: g.image_url };
    })
  );

  const isMe = member.id === viewer.id;

  return (
    <ClubShell
      profile={viewer}
      title={`@${member.username}`}
      activePath="/members"
      memberCount={memberCount}
    >
      <div className="flex items-center justify-between gap-2">
        <Link href="/members" className="retro-btn px-2.5 py-1 text-xs inline-flex items-center gap-1">
          <ArrowLeft className="w-3.5 h-3.5" /> all members
        </Link>
        {isMe ? (
          <Link
            href="/settings"
            className="retro-btn px-3 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Settings className="w-3.5 h-3.5" /> edit shrine
          </Link>
        ) : (
          <MessageMemberButton memberId={member.id} />
        )}
      </div>

      {/* Profile Header Card */}
      <section className="retro-window">
        <div className="retro-titlebar">member shrine</div>
        <div className="p-5 bg-[#fbf8f1] flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <Avatar name={member.display_name} src={signedAvatar} size="xl" />
          <div className="space-y-1.5 min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-gothic text-3xl leading-none">{member.display_name}</h2>
              {member.role === 'admin' && (
                <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded border border-[#9a4a46] bg-[#f4dedc] inline-flex items-center gap-0.5">
                  <Shield className="w-2.5 h-2.5" /> admin
                </span>
              )}
            </div>
            <p className="text-xs club-muted">
              @{member.username} · {formatRelativeLastSeen(presence?.last_seen_at)}
            </p>
            <p className="text-sm leading-relaxed pt-1">
              {member.bio || 'No bio written yet.'}
            </p>
            <p className="text-[11px] club-muted inline-flex items-center gap-1 pt-0.5">
              <Calendar className="w-3 h-3" /> joined{' '}
              {new Date(member.created_at).toLocaleDateString('en-IN', {
                month: 'short',
                year: 'numeric',
              })}
            </p>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Recent posts */}
        <section className="retro-window">
          <div className="retro-titlebar">recent updates ({recentPosts?.length ?? 0})</div>
          <div className="p-4 space-y-2.5 text-xs bg-[#fbf8f1]">
            {!recentPosts?.length ? (
              <p className="club-muted">No updates posted yet.</p>
            ) : (
              recentPosts.map((p) => (
                <article key={p.id} className="border border-[#d6cec0] rounded bg-[#fffdf8] p-3 space-y-1">
                  <p className="whitespace-pre-wrap leading-relaxed">{p.content}</p>
                  <p className="text-[10px] club-muted">
                    {new Date(p.created_at).toLocaleDateString('en-IN', {
                      month: 'short',
                      day: 'numeric',
                    })}
                  </p>
                </article>
              ))
            )}
          </div>
        </section>

        {/* Music & recs */}
        <section className="retro-window">
          <div className="retro-titlebar">shelf picks ({recentMedia?.length ?? 0})</div>
          <div className="p-4 space-y-2 text-xs bg-[#fbf8f1]">
            {!recentMedia?.length ? (
              <p className="club-muted">Nothing on their shelf yet.</p>
            ) : (
              recentMedia.map((item) => (
                <div key={item.id} className="border border-[#d6cec0] rounded bg-[#fffdf8] p-2.5 space-y-0.5">
                  <div>
                    <span className="uppercase text-[10px] font-bold mr-1.5">[{item.category}]</span>
                    <strong>{item.title}</strong>
                  </div>
                  {item.note && <p className="club-muted">{item.note}</p>}
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Shared photos */}
      <section className="retro-window">
        <div className="retro-titlebar">photos ({galleryResolved.length})</div>
        <div className="p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 bg-[#fbf8f1]">
          {galleryResolved.length === 0 ? (
            <p className="text-xs club-muted col-span-full">No photos shared yet.</p>
          ) : (
            galleryResolved.map((g) =>
              g.src ? (
                <Link
                  key={g.id}
                  href="/gallery"
                  className="block rounded overflow-hidden border border-[#26201a] aspect-square bg-[#e6dfd1]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={g.src}
                    alt={g.caption || 'gallery photo'}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </Link>
              ) : null
            )
          )}
        </div>
      </section>
    </ClubShell>
  );
}
