export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';

export default async function MembersPage() {
  await requireApprovedMember();
  const supabase = await createClient();
  const { data: members } = await supabase
    .from('profiles')
    .select('id, username, display_name, role, bio')
    .eq('status', 'approved')
    .order('created_at', { ascending: true });

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between">
          <h1 className="font-gothic text-3xl leading-none">members</h1>
          <Link href="/" className="retro-btn text-xs">home</Link>
        </header>
        <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {(members ?? []).map((m) => (
            <div key={m.id} className="border border-[#26201a] bg-[#fbf8f1] p-3 space-y-1">
              <div className="font-bold">
                {m.display_name} <span className="font-normal text-[#5e5548]">@{m.username}</span>
                {m.role === 'admin' && <span className="ml-2 text-[10px] text-[#9a4a46]">[ADMIN]</span>}
              </div>
              <p className="text-[#5e5548]">{m.bio || 'No bio written yet.'}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
