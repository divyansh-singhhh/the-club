export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { signGuestbook } from '@/app/actions';
import ClubShell from '@/components/ClubShell';

export default async function GuestbookPage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const [{ data: entries }, { count: memberCount }] = await Promise.all([
    supabase
      .from('guestbook_entries')
      .select('id, message, created_at, profiles(display_name, username)')
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);

  return (
    <ClubShell profile={profile} title="guestbook" activePath="/guestbook" memberCount={memberCount}>
      <section className="retro-window">
        <div className="retro-titlebar">sign the guestbook</div>
        <form action={signGuestbook} className="p-4 space-y-2.5 text-xs">
          <textarea name="message" rows={2} required maxLength={500} placeholder="leave a note..." className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          <button type="submit" className="retro-btn font-bold px-4 py-1.5">sign</button>
        </form>
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">signatures</div>
        <div className="p-4 space-y-2.5 text-xs">
          {!entries?.length ? (
            <p className="text-[#5e5548]">No signatures yet.</p>
          ) : (
            entries.map((e) => (
              <div key={e.id} className="border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 space-y-1">
                <div className="font-bold">
                  {(e.profiles as { display_name?: string } | null)?.display_name || 'member'}
                </div>
                <p className="leading-relaxed">{e.message}</p>
              </div>
            ))
          )}
        </div>
      </section>
    </ClubShell>
  );
}
