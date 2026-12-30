export const instant = false;

import { Trash2 } from 'lucide-react';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { addMediaItem, deleteMediaItem } from '@/app/actions';
import ClubShell from '@/components/ClubShell';
import MusicCard from '@/components/chat/MusicCard';
import type { MusicMetadata } from '@/lib/chat/types';

export default async function MediaPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();

  const [{ data: items }, { count: memberCount }] = await Promise.all([
    supabase
      .from('media_items')
      .select('id, author_id, title, category, note, music_meta, profiles(display_name)')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);

  return (
    <ClubShell profile={profile} title="music & recs" activePath="/media" memberCount={memberCount}>
      {params.error && (
        <div className="border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 rounded text-xs">
          {params.error}
        </div>
      )}

      <section className="retro-window">
        <div className="retro-titlebar">add recommendation</div>
        <form action={addMediaItem} className="p-4 space-y-2.5 text-xs bg-[#fbf8f1]">
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              name="title"
              required
              maxLength={160}
              placeholder="song, album, book, or show"
              className="flex-1 border border-[#26201a] bg-[#fffdf8] px-2.5 py-2"
            />
            <select name="category" className="border border-[#26201a] bg-[#fffdf8] px-2.5 py-2">
              <option value="music">music</option>
              <option value="book">book</option>
              <option value="film/tv">film/tv</option>
              <option value="game">game</option>
            </select>
          </div>
          <input
            name="music_url"
            type="url"
            placeholder="optional link: Spotify, YouTube Music, Apple Music, or SoundCloud"
            className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2"
          />
          <input
            name="note"
            maxLength={500}
            placeholder="why it's good..."
            className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2"
          />
          <button type="submit" className="retro-btn font-bold px-4 py-1.5">
            add to shelf
          </button>
        </form>
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">the shelf ({items?.length ?? 0})</div>
        <div className="p-4 space-y-3 text-xs">
          {!items?.length ? (
            <p className="club-muted text-center py-6">Nothing on the shelf yet.</p>
          ) : (
            items.map((m) => {
              const authorName =
                (m.profiles as { display_name?: string } | null)?.display_name || 'member';
              const canDelete = m.author_id === profile.id || profile.role === 'admin';
              const musicMeta = (m as { music_meta?: MusicMetadata | null }).music_meta ?? null;

              return (
                <div
                  key={m.id}
                  className="group border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="uppercase text-[10px] font-bold px-1.5 py-0.5 rounded border border-[#9a4a46] bg-[#f4dedc] mr-2">
                        {m.category}
                      </span>
                      <strong className="text-sm">{m.title}</strong>
                    </div>
                    {canDelete && (
                      <form action={deleteMediaItem}>
                        <input type="hidden" name="id" value={m.id} />
                        <button
                          type="submit"
                          aria-label="Remove item"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    )}
                  </div>
                  {musicMeta && <MusicCard metadata={musicMeta} sharedBy={authorName} compact />}
                  {m.note && <p className="leading-relaxed">{m.note}</p>}
                  <p className="text-[11px] club-muted">added by {authorName}</p>
                </div>
              );
            })
          )}
        </div>
      </section>
    </ClubShell>
  );
}
