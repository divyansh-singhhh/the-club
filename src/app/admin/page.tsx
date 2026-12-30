export const instant = false;

import Link from 'next/link';
import { requireAdmin } from '@/lib/auth-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateInviteAction, setMemberStatus } from '@/app/actions';

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const { profile } = await requireAdmin();
  const admin = createAdminClient();

  const [{ data: invites }, { data: members }] = await Promise.all([
    admin
      .from('invites')
      .select('id, code, expires_at, used_at, created_at')
      .order('created_at', { ascending: false })
      .limit(25),
    admin
      .from('profiles')
      .select('id, email, username, display_name, role, status, created_at')
      .order('created_at', { ascending: false }),
  ]);

  const approvedCount = (members ?? []).filter((m) => m.status === 'approved').length;

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-5xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="font-gothic text-3xl leading-none">admin desk</h1>
            <p className="text-[11px] text-[#5e5548] mt-1">
              {profile.display_name} · {approvedCount} / 15 approved slots
            </p>
          </div>
          <div className="flex gap-2">
            <Link href="/" className="retro-btn text-xs">
              home
            </Link>
            <form action={generateInviteAction}>
              <button type="submit" className="retro-btn text-xs font-bold">
                + generate invite
              </button>
            </form>
          </div>
        </header>

        {params.error && (
          <div className="mx-4 mt-4 border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 text-xs text-[#6e2420]">
            {params.error}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 text-xs">
          <section className="retro-window">
            <div className="retro-titlebar">member approvals</div>
            <div className="p-3 space-y-2">
              {(members ?? []).length === 0 ? (
                <p className="text-[#5e5548]">No profiles yet.</p>
              ) : (
                (members ?? []).map((m) => (
                  <div
                    key={m.id}
                    className="border border-[#26201a] bg-[#fbf8f1] p-2.5 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div>
                      <div className="font-bold">
                        {m.display_name} <span className="font-normal">(@{m.username})</span>
                      </div>
                      <div className="text-[11px] text-[#5e5548]">
                        {m.email} · {m.role} · <strong>{m.status}</strong>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <form action={setMemberStatus}>
                        <input type="hidden" name="member_id" value={m.id} />
                        <input type="hidden" name="status" value="approved" />
                        <button type="submit" className="retro-btn text-[11px] px-2 py-1">
                          approve
                        </button>
                      </form>
                      <form action={setMemberStatus}>
                        <input type="hidden" name="member_id" value={m.id} />
                        <input type="hidden" name="status" value="rejected" />
                        <button type="submit" className="retro-btn text-[11px] px-2 py-1">
                          reject
                        </button>
                      </form>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="retro-window">
            <div className="retro-titlebar">invite codes</div>
            <div className="p-3 space-y-2">
              {(invites ?? []).length === 0 ? (
                <p className="text-[#5e5548]">No invites generated yet.</p>
              ) : (
                (invites ?? []).map((inv) => (
                  <div
                    key={inv.id}
                    className="border border-[#26201a] bg-[#fbf8f1] p-2.5 flex items-center justify-between gap-2"
                  >
                    <code className="font-mono text-xs select-all">{inv.code}</code>
                    <span className="text-[11px] text-[#5e5548]">
                      {inv.used_at ? 'used' : 'active'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
