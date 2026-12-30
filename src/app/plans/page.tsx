export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';
import { createClient } from '@/lib/supabase/server';
import { createPlan } from '@/app/actions';

export default async function PlansPage() {
  await requireApprovedMember();
  const supabase = await createClient();
  const { data: plans } = await supabase
    .from('plans')
    .select('id, title, details, event_date, profiles(display_name)')
    .order('created_at', { ascending: false });

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between">
          <h1 className="font-gothic text-3xl leading-none">plans & polls</h1>
          <Link href="/" className="retro-btn text-xs">home</Link>
        </header>
        <div className="p-4 space-y-4 text-xs">
          <form action={createPlan} className="retro-window p-3 space-y-2">
            <div className="font-bold">propose a plan</div>
            <input name="title" required placeholder="e.g. Friday movie night" className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
            <input name="event_date" placeholder="When? (e.g. Jan 3, 9pm)" className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
            <textarea name="details" rows={2} placeholder="details..." className="w-full border border-[#26201a] bg-[#fbf8f1] px-2 py-1.5" />
            <button type="submit" className="retro-btn font-bold px-3 py-1">create plan</button>
          </form>
          <div className="space-y-2">
            {!plans?.length ? <p className="text-[#5e5548]">No plans yet.</p> : plans.map((p) => (
              <div key={p.id} className="border border-[#26201a] bg-[#fbf8f1] p-3 space-y-1">
                <div className="font-bold">{p.title} {p.event_date && <span className="font-normal text-[#5e5548]">· {p.event_date}</span>}</div>
                {p.details && <p>{p.details}</p>}
                <p className="text-[10px] text-[#5e5548]">proposed by {(p.profiles as { display_name?: string } | null)?.display_name || 'member'}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
