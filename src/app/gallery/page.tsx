export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import ClubShell from '@/components/ClubShell';
import GalleryClient, { type GalleryItemRow } from '@/components/GalleryClient';

export default async function GalleryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();

  const [{ data: items }, { count: memberCount }] = await Promise.all([
    supabase
      .from('gallery_items')
      .select('id, author_id, image_url, storage_path, caption, created_at, profiles(display_name)')
      .order('created_at', { ascending: false })
      .limit(60),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);

  const rows: GalleryItemRow[] = (items ?? []).map((item) => ({
    id: item.id,
    author_id: item.author_id,
    image_url: item.image_url ?? null,
    storage_path: (item as { storage_path?: string | null }).storage_path ?? null,
    caption: item.caption ?? null,
    created_at: item.created_at,
    author_name: (item.profiles as { display_name?: string } | null)?.display_name || 'member',
  }));

  return (
    <ClubShell profile={profile} title="gallery" activePath="/gallery" memberCount={memberCount}>
      <GalleryClient
        items={rows}
        currentUserId={profile.id}
        isAdmin={profile.role === 'admin'}
        initialError={params.error}
      />
    </ClubShell>
  );
}
