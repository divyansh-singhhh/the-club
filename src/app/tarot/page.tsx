import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import ClubShell from '@/components/ClubShell';
import TarotReader from '@/components/TarotReader';

export const instant = false;

export default async function TarotPage() {
  const { user, profile } = await requireApprovedMember();
  const supabase = await createClient();

  const [{ data: members }, { count: memberCount }, { data: shouts }] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, display_name, username')
      .eq('status', 'approved')
      .order('display_name', { ascending: true }),
    supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'approved'),
    supabase
      .from('shouts')
      .select('id, message, created_at, profiles(display_name, username)')
      .order('created_at', { ascending: false })
      .limit(25),
  ]);

  const otherMembers = (members || []).filter((m) => m.id !== user.id);

  return (
    <ClubShell
      profile={profile}
      title="tarot"
      activePath="/tarot"
      memberCount={memberCount}
      initialShouts={(shouts || []) as never}
    >
      <section className="space-y-2">
        <p className="text-xs text-[#4a3b2e]">
          Pull a 3-card spread for yourself or pick someone else in the club. Reversals are fair game.
        </p>
        <TarotReader
          currentUserName={profile.display_name || profile.username || 'you'}
          members={otherMembers.length ? otherMembers : (members || [])}
        />
      </section>
    </ClubShell>
  );
}
