export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { addMediaItem } from '@/app/actions';

export default async function MediaPage() {
  await requireApprovedMember();
  const supabase = await createClient();
  const { data: items } = await supabase
    .from('media_items')
    .select('id, title, category, note, profiles(display_name)')
    .order('created_at', { ascending: false });

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between">
          <h1 className="font-gothic text-3xl leading-none">music & recs</h1>
          <Link href="/" className="retro-btn text-xs">home</Link>
        </header>
        <div className="p-4 space-y-4 text-xs">
          <form action={addMediaItem} className="retro-window p-3 space-y-2">
            <div className="font-bold">add recommendation</div>
            <div className="flex gap-2">
              <input name="title" required placeholder="song, album, book, or show" className="flex-1 border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
              <select name="category" className="border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5">
                <option value="music">music</option>
                <option value="book">book</option>
                <option value="film/tv">film/tv</option>
                <option value="game">game</option>
              </select>
            </div>
            <input name="note" placeholder="why it's good..." className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
            <button type="submit" className="retro-btn font-bold px-3 py-1">add to shelf</button>
          </form>
          <div className="space-y-2">
            {!items?.length ? <p className="text-[#5e5548]">Nothing on the shelf yet.</p> : items.map((m) => (
              <div key={m.id} className="border border-[#26201a] bg-[#fbf8f1] p-3">
                <span className="uppercase text-[10px] font-bold text-[#9a4a46] mr-2">[{m.category}]</span>
                <strong>{m.title}</strong>
                {m.note && <p className="mt-1">{m.note}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
