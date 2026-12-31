import Image from 'next/image';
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

      <section className="card-lace shadow-[3px_3px_0_rgba(44,33,25,0.18)] mt-4">
        <div className="header-crimson px-4 py-1.5 text-xs font-bold uppercase tracking-widest font-mono">
          profile picture
        </div>
        <form action={updateAvatar} className="p-4 flex flex-wrap items-center gap-4 bg-[#f6f1e6]">
          <div className="h-16 w-16 shrink-0 overflow-hidden rounded-sm border-2 border-[#2c2119] bg-[#e6dfd1] flex items-center justify-center font-mono text-xl font-bold text-[#5c1922]">
            {(profile as { avatar_url?: string | null }).avatar_url ? (
              <Image
                src={(profile as { avatar_url?: string | null }).avatar_url!}
                alt={profile.display_name}
                width={64}
                height={64}
                className="h-full w-full object-cover"
              />
            ) : (
              profile.display_name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="space-y-2 min-w-0 flex-1">
            <input
              type="file"
              name="avatar"
              accept="image/png,image/jpeg,image/webp,image/gif"
              required
              className="block w-full text-xs font-mono text-[#2c2119] file:mr-3 file:rounded-sm file:border file:border-[#2c2119] file:bg-[#fffdf8] file:px-3 file:py-1 file:text-xs file:font-bold file:cursor-pointer"
            />
            <p className="text-[11px] font-mono text-[#6e6152]">
              png, jpg, webp, or gif — max 2MB
            </p>
          </div>
          <button
            type="submit"
            className="rounded-sm border border-[#2c2119] bg-[#5c1922] px-4 py-1.5 text-xs font-bold font-mono uppercase tracking-wider text-[#f4ead2] shadow-[2px_2px_0_#2c2119] hover:bg-[#75222d]"
          >
            upload pfp
          </button>
        </form>
      </section>
    </ClubShell>
  );
}
