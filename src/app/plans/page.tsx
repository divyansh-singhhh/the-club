export const instant = false;

import { Trash2 } from 'lucide-react';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { createPlan, deletePlan } from '@/app/actions';
import ClubShell from '@/components/ClubShell';

export default async function PlansPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const { profile } = await requireApprovedMember();
  const supabase = await createClient();
  const [{ data: plans }, { count: memberCount }] = await Promise.all([
    supabase
      .from('plans')
      .select('id, author_id, title, details, event_date, profiles(display_name)')
      .order('created_at', { ascending: false })
      .limit(50),
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('status', 'approved'),
  ]);

  return (
    <ClubShell profile={profile} title="plans & polls" activePath="/plans" memberCount={memberCount}>
      {params.error && (
        <div className="border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 rounded text-xs">
          {params.error}
        </div>
      )}

      <section className="retro-window">
        <div className="retro-titlebar">propose a plan</div>
        <form action={createPlan} className="p-4 space-y-2.5 text-xs bg-[#fbf8f1]">
          <input
            name="title"
            required
            maxLength={140}
            placeholder="e.g. Friday movie night"
            className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2"
          />
          <input
            name="event_date"
            maxLength={80}
            placeholder="When? (e.g. Jan 3, 9pm)"
            className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2"
          />
          <textarea
            name="details"
            rows={2}
            maxLength={1000}
            placeholder="details..."
            className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2"
          />
          <button type="submit" className="retro-btn font-bold px-4 py-1.5">
            create plan
          </button>
        </form>
      </section>

      <section className="retro-window">
        <div className="retro-titlebar">upcoming ideas ({plans?.length ?? 0})</div>
        <div className="p-4 space-y-2.5 text-xs">
          {!plans?.length ? (
            <p className="club-muted text-center py-6">No plans yet — pitch something above.</p>
          ) : (
            plans.map((p) => {
              const canDelete = p.author_id === profile.id || profile.role === 'admin';
              return (
                <div
                  key={p.id}
                  className="group border border-[#26201a] rounded bg-[#fbf8f1] p-3.5 space-y-1"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="font-bold text-sm">
                      {p.title}{' '}
                      {p.event_date && (
                        <span className="font-normal text-xs club-muted">· {p.event_date}</span>
                      )}
                    </div>
                    {canDelete && (
                      <form action={deletePlan}>
                        <input type="hidden" name="id" value={p.id} />
                        <button
                          type="submit"
                          aria-label="Delete plan"
                          className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    )}
                  </div>
                  {p.details && <p className="leading-relaxed">{p.details}</p>}
                  <p className="text-[11px] club-muted">
                    proposed by {(p.profiles as { display_name?: string } | null)?.display_name || 'member'}
                  </p>
                </div>
              );
            })
          )}
        </div>
      </section>
    </ClubShell>
  );
}
