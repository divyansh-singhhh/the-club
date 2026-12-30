export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { updateProfile } from '@/app/actions';
import ClubShell from '@/components/ClubShell';
import AvatarUploader from '@/components/AvatarUploader';

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; saved?: string }>;
}) {
  const params = await searchParams;
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const { count: memberCount } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('status', 'approved');

  return (
    <ClubShell profile={profile} title="settings" activePath="/settings" memberCount={memberCount}>
      {params.error && (
        <div className="max-w-xl border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 rounded text-xs">
          {params.error}
        </div>
      )}
      {params.saved && (
        <div className="max-w-xl border border-[#2f7d4d] bg-[#e3efe7] px-3 py-2 rounded text-xs font-bold">
          Shrine updated!
        </div>
      )}

      <section className="retro-window max-w-xl">
        <div className="retro-titlebar">profile picture</div>
        <div className="p-4 bg-[#fbf8f1]">
          <AvatarUploader
            displayName={profile.display_name}
            avatarPath={profile.avatar_path}
            avatarUrl={profile.avatar_url}
          />
        </div>
      </section>

      <section className="retro-window max-w-xl">
        <div className="retro-titlebar">edit your shrine</div>
        <form action={updateProfile} className="p-4 space-y-3 text-xs bg-[#fbf8f1]">
          <div>
            <label className="block font-bold mb-1" htmlFor="settings-display">
              display name
            </label>
            <input
              id="settings-display"
              name="display_name"
              defaultValue={profile.display_name}
              required
              maxLength={40}
              className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2"
            />
          </div>
          <div>
            <label className="block font-bold mb-1" htmlFor="settings-username">
              username (locked)
            </label>
            <input
              id="settings-username"
              value={`@${profile.username}`}
              disabled
              className="w-full border border-[#9b9082] bg-[#efe9dc] px-2.5 py-2 opacity-75"
            />
          </div>
          <div>
            <label className="block font-bold mb-1" htmlFor="settings-bio">
              bio
            </label>
            <textarea
              id="settings-bio"
              name="bio"
              rows={3}
              maxLength={300}
              defaultValue={profile.bio || ''}
              placeholder="Write a short line for your club shrine..."
              className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2"
            />
          </div>
          <button type="submit" className="retro-btn font-bold px-4 py-1.5">
            save shrine
          </button>
        </form>
      </section>
    </ClubShell>
  );
}
