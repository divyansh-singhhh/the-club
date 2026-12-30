export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { updateProfile } from '@/app/actions';

export default async function SettingsPage() {
  const { profile } = await requireApprovedMember();

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between">
          <h1 className="font-gothic text-3xl leading-none">settings</h1>
          <Link href="/" className="retro-btn text-xs">home</Link>
        </header>
        <form action={updateProfile} className="p-4 space-y-3 text-xs">
          <div>
            <label className="block font-bold mb-1">display name</label>
            <input name="display_name" defaultValue={profile.display_name} required className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
          </div>
          <div>
            <label className="block font-bold mb-1">bio</label>
            <textarea name="bio" rows={3} defaultValue={profile.bio || ''} className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
          </div>
          <button type="submit" className="retro-btn font-bold px-3 py-1.5">save shrine</button>
        </form>
      </div>
    </div>
  );
}
