export const instant = false;

import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { createPlan } from '@/app/actions';
import ClubShell from '@/components/ClubShell';
import DeskCalendar from '@/components/DeskCalendar';

export default async function PlansPage() {
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const [{ data: plans }, { count: memberCount }] = await Promise.all([
    supabase
      .from('plans')
      .select('id, title, details, event_date, profiles(display_name)')
      .order('created_at', { ascending: false }),
    supabase.from('profiles').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);

  
  const { data: events } = await supabase
    .from('club_events')
    .select('id, title, event_date, note')
    .order('event_date', { ascending: true });

  return (
    <ClubShell profile={profile} title="plans & polls" activePath="/plans" memberCount={memberCount}>
      <div className="mb-5">
        <DeskCalendar initialEvents={events ?? []} />
      </div>

      <section className="retro-window">
        <div className="retro-titlebar">propose a plan</div>
        <form action={createPlan} className="p-4 space-y-2.5 text-xs">
          <input name="title" required placeholder="e.g. Friday movie night" className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          <input name="event_date" placeholder="When? (e.g. Jan 3, 9pm)" className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          <textarea name="details" rows={2} placeholder="details..." className="w-full border border-[#26201a] bg-[#fbf8f1] px-2.5 py-2" />
          <button type="submit" className="retro-btn font-bold px-4 py-1.5">create plan</button>
        </form>
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">upcoming ideas</div>
        <div className="p-4 space-y-2.5 text-xs">
          {!plans?.length ? (
            <p className="text-[#5e5548]">No plans yet — pitch something above.</p>
          ) : (
            plans.map((p) => (
              <div key={p.id} className="border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 space-y-1">
                <div className="font-bold text-sm">
                  {p.title}{' '}
                  {p.event_date && <span className="font-normal text-xs text-[#5e5548]">· {p.event_date}</span>}
                </div>
                {p.details && <p className="leading-relaxed">{p.details}</p>}
                <p className="text-[11px] text-[#5e5548]">
                  proposed by {(p.profiles as { display_name?: string } | null)?.display_name || 'member'}
                </p>
              </div>
            ))
          )}
        </div>
      </section>
    </ClubShell>
  );
}
