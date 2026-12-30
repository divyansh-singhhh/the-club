export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import ClubShell from '@/components/ClubShell';
import MembersClient from '@/components/MembersClient';
import type { ClubMember } from '@/lib/chat/types';

export default async function MembersPage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();

  const [membersRes, presenceRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, display_name, role, bio, avatar_url, avatar_path, created_at')
      .eq('status', 'approved')
      .order('created_at', { ascending: true }),
    supabase.from('user_presence').select('user_id, last_seen_at'),
  ]);

  const presenceMap = new Map<string, string>();
  for (const p of presenceRes.data ?? []) {
    presenceMap.set(p.user_id, p.last_seen_at);
  }

  const members: ClubMember[] = (membersRes.data ?? []).map((m) => ({
    id: m.id,
    username: m.username,
    display_name: m.display_name,
    role: m.role as 'admin' | 'member',
    bio: m.bio,
    avatar_url: m.avatar_url,
    avatar_path: (m as { avatar_path?: string | null }).avatar_path ?? null,
    created_at: m.created_at,
    last_seen_at: presenceMap.get(m.id) ?? null,
  }));

  return (
    <ClubShell
      profile={profile}
      title="members"
      activePath="/members"
      memberCount={members.length}
    >
      <MembersClient members={members} currentUserId={profile.id} />
    </ClubShell>
  );
}
