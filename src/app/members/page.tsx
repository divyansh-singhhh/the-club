export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import ClubShell from '@/components/ClubShell';

export default async function MembersPage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const { data: members } = await supabase
    .from('profiles')
    .select('id, username, display_name, role, bio')
    .eq('status', 'approved')
    .order('created_at', { ascending: true });

  return (
    <ClubShell profile={profile} title="members" activePath="/members" memberCount={members?.length ?? 0}>
      <section className="retro-window">
        <div className="retro-titlebar">approved roster</div>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {(members ?? []).map((m) => (
            <div key={m.id} className="border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 space-y-1.5">
              <div className="font-bold text-sm">
                {m.display_name} <span className="font-normal text-xs text-[#5e5548]">@{m.username}</span>
                {m.role === 'admin' && <span className="ml-2 text-[10px] text-[#9a4a46]">[ADMIN]</span>}
              </div>
              <p className="text-[#5e5548] leading-relaxed">{m.bio || 'No bio written yet.'}</p>
            </div>
          ))}
        </div>
      </section>
    </ClubShell>
  );
}
