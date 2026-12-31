export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import {updateProfile, updateAvatar} from '@/app/actions';
import ClubShell from '@/components/ClubShell';

export default async function SettingsPage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const { count: memberCount } = await supabase
    .from('profiles')
    .select('*', { count: 'exact', head: true })
    .eq('status', 'approved');

  return (
    <ClubShell profile={profile} title="settings" activePath="/settings" memberCount={memberCount}>
      <section className="retro-window max-w-xl">
        <div className="retro-titlebar">edit your shrine</div>
        <form action={updateProfile} className="p-4 space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">display name</label>
            <input name="display_name" defaultValue={profile.display_name} required className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          </div>
          <div>
            <label className="block font-bold mb-1">bio</label>
            <textarea name="bio" rows={3} defaultValue={profile.bio || ''} className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          </div>
          <button type="submit" className="retro-btn font-bold px-4 py-1.5">save shrine</button>
        </form>
      </section>
    </ClubShell>
  );
}
