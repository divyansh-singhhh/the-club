import Image from 'next/image';
export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { addGalleryItem } from '@/app/actions';
import ClubShell from '@/components/ClubShell';

export default async function GalleryPage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const [{ data: items }, { count: memberCount }] = await Promise.all([
    supabase
      .from('gallery_items')
      .select('id, image_url, caption, profiles(display_name)')
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);

  return (
    <ClubShell profile={profile} title="gallery" activePath="/gallery" memberCount={memberCount}>
      <section className="retro-window">
        <div className="retro-titlebar">add photo (upload file or paste url)</div>
        <form action={addGalleryItem} className="p-4 space-y-2.5 text-xs">
          <input
            name="image_file"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2"
          />
          <p className="text-[10px] text-[#5e5548] uppercase tracking-wider">or paste an image url</p>
          <input name="image_url" type="url" placeholder="https://..." className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          <input name="caption" type="text" placeholder="caption (optional)" className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          <button type="submit" className="retro-btn font-bold px-4 py-1.5">post photo</button>
        </form>
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">club photos</div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs">
          {!items?.length ? (
            <p className="text-[#5e5548]">No photos yet — paste an image link above to start the wall.</p>
          ) : (
            items.map((item) => (
              <div key={item.id} className="border border-[#26201a] rounded bg-[#fbf8f1] p-2 space-y-1.5">
                <Image unoptimized src={item.image_url} alt={item.caption || 'gallery'} width={600} height={176} className="w-full h-44 object-cover rounded border border-[#26201a]" />
                {item.caption && <p className="leading-snug">{item.caption}</p>}
                <p className="text-[11px] text-[#5e5548]">
                  by {(item.profiles as { display_name?: string } | null)?.display_name || 'member'}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </ClubShell>
  );
}
