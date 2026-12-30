export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import ClubShell from '@/components/ClubShell';
import ChatWorkspace from '@/components/chat/ChatWorkspace';

export default async function MessagesPage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const { count: memberCount } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'approved');

  return (
    <ClubShell
      profile={profile}
      title="messages"
      activePath="/messages"
      memberCount={memberCount}
      fullWidthContent
    >
      <ChatWorkspace
        currentUserId={profile.id}
        currentDisplayName={profile.display_name}
        currentUsername={profile.username}
      />
    </ClubShell>
  );
}
