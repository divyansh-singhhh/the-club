export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { addMediaItem } from '@/app/actions';
import ClubShell from '@/components/ClubShell';

export default async function MediaPage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const [{ data: items }, { count: memberCount }] = await Promise.all([
    supabase
      .from('media_items')
      .select('id, title, category, note, profiles(display_name)')
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);

  return (
    <ClubShell profile={profile} title="music & recs" activePath="/media" memberCount={memberCount}>
      <section className="retro-window">
        <div className="retro-titlebar">add recommendation</div>
        <form action={addMediaItem} className="p-4 space-y-2.5 text-xs">
          <div className="flex flex-col sm:flex-row gap-2">
            <input name="title" required placeholder="song, album, book, or show" className="flex-1 border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
            <select name="category" className="border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2">
              <option value="music">music</option>
              <option value="book">book</option>
              <option value="film/tv">film/tv</option>
              <option value="game">game</option>
            </select>
          </div>
          <input name="note" placeholder="why it's good..." className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          <button type="submit" className="retro-btn font-bold px-4 py-1.5">add to shelf</button>
        </form>
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">the shelf</div>
        <div className="p-4 space-y-2.5 text-xs">
          {!items?.length ? (
            <p className="text-[#5e5548]">Nothing on the shelf yet.</p>
          ) : (
            items.map((m) => (
              <div key={m.id} className="border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 space-y-1">
                <div>
                  <span className="uppercase text-[10px] font-bold text-[#9a4a46] mr-2">[{m.category}]</span>
                  <strong className="text-sm">{m.title}</strong>
                </div>
                {m.note && <p className="leading-relaxed">{m.note}</p>}
                <p className="text-[11px] text-[#5e5548]">
                  added by {(m.profiles as { display_name?: string } | null)?.display_name || 'member'}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </ClubShell>
  );
}
