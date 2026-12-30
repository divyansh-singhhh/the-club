export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { signGuestbook } from '@/app/actions';

export default async function GuestbookPage() {
  await requireApprovedMember();
  const supabase = await createClient();
  const { data: entries } = await supabase
    .from('guestbook_entries')
    .select('id, message, created_at, profiles(display_name, username)')
    .order('created_at', { ascending: false });

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between">
          <h1 className="font-gothic text-3xl leading-none">guestbook</h1>
          <Link href="/" className="retro-btn text-xs">home</Link>
        </header>
        <div className="p-4 space-y-4 text-xs">
          <form action={signGuestbook} className="retro-window p-3 space-y-2">
            <div className="font-bold">sign the guestbook</div>
            <textarea name="message" rows={2} required maxLength={500} placeholder="leave a note..." className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
            <button type="submit" className="retro-btn font-bold px-3 py-1">sign</button>
          </form>
          <div className="space-y-2">
            {!entries?.length ? <p className="text-[#5e5548]">No signatures yet.</p> : entries.map((e) => (
              <div key={e.id} className="border border-[#26201a] bg-[#fbf8f1] p-3">
                <div className="font-bold mb-1">
                  {(e.profiles as { display_name?: string } | null)?.display_name || 'member'}
                </div>
                <p>{e.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
