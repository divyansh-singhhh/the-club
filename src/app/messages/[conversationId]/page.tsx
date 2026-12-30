export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import ClubShell from '@/components/ClubShell';
import ChatWorkspace from '@/components/chat/ChatWorkspace';
import { uuidSchema } from '@/lib/validation';
import { redirect } from 'next/navigation';

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ conversationId: string }>;
}) {
  const { conversationId } = await params;
  if (!uuidSchema.safeParse(conversationId).success) {
    redirect('/messages');
  }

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
        initialConversationId={conversationId}
      />
    </ClubShell>
  );
}
