export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { addGalleryItem } from '@/app/actions';

export default async function GalleryPage() {
  await requireApprovedMember();
  const supabase = await createClient();
  const { data: items } = await supabase
    .from('gallery_items')
    .select('id, image_url, caption, profiles(display_name)')
    .order('created_at', { ascending: false });

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between">
          <h1 className="font-gothic text-3xl leading-none">gallery</h1>
          <Link href="/" className="retro-btn text-xs">home</Link>
        </header>
        <div className="p-4 space-y-4 text-xs">
          <form action={addGalleryItem} className="retro-window p-3 space-y-2">
            <div className="font-bold">add photo (paste image URL)</div>
            <input name="image_url" type="url" required placeholder="https://..." className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
            <input name="caption" type="text" placeholder="caption (optional)" className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
            <button type="submit" className="retro-btn font-bold px-3 py-1">post photo</button>
          </form>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {!items?.length ? <p className="text-[#5e5548]">No photos yet.</p> : items.map((item) => (
              <div key={item.id} className="border border-[#26201a] bg-[#fbf8f1] p-2 space-y-1.5">
                <img src={item.image_url} alt={item.caption || 'gallery'} className="w-full h-44 object-cover border border-[#26201a]" />
                {item.caption && <p>{item.caption}</p>}
                <p className="text-[10px] text-[#5e5548]">by {(item.profiles as { display_name?: string } | null)?.display_name || 'member'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
