export const instant = false;

import Link from 'next/link';
import { Home, KeyRound, ShieldAlert } from 'lucide-react';
import { requireAdmin } from '@/lib/auth-guard';
import { createAdminClient } from '@/lib/supabase/admin';
import { generateInviteAction, setMemberStatus } from '@/app/actions';
import AdminConsole from '@/components/AdminConsole';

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
      .limit(30),
    admin
      .from('profiles')
      .select('id, email, username, display_name, role, status, created_at')
      .order('created_at', { ascending: false }),
  ]);

  const approvedCount = (members ?? []).filter((m) => m.status === 'approved').length;

  return (
    <div className="min-h-screen py-6 px-3 sm:px-4">
      <div className="max-w-5xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-gothic text-3xl leading-none flex items-center gap-2">
              <KeyRound className="w-6 h-6" /> admin desk
            </h1>
            <p className="text-[11px] club-muted mt-1">
              {profile.display_name} · {approvedCount} / 15 approved slots
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/" className="retro-btn text-xs px-3 py-1.5 inline-flex items-center gap-1">
              <Home className="w-3.5 h-3.5" /> home
            </Link>
            <form action={generateInviteAction}>
              <button
                type="submit"
                className="retro-btn text-xs font-bold px-3 py-1.5"
              >
                + generate invite
              </button>
            </form>
          </div>
        </header>

        {params.error && (
          <div className="mx-4 mt-4 border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 rounded text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{params.error}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4 text-xs">
          <section className="retro-window">
            <div className="retro-titlebar">member approvals ({members?.length ?? 0})</div>
            <div className="p-3 space-y-2 bg-[#f4efe4]">
              {(members ?? []).length === 0 ? (
                <p className="club-muted">No profiles yet.</p>
              ) : (
                (members ?? []).map((m) => {
                  const isSelf = m.id === profile.id;
                  return (
                    <div
                      key={m.id}
                      className="border border-[#26201a] rounded bg-[#fbf8f1] p-2.5 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <div className="font-bold">
                          {m.display_name}{' '}
                          <span className="font-normal club-muted">(@{m.username})</span>
                        </div>
                        <div className="text-[11px] club-muted break-all">
                          {m.email} · {m.role} · <strong>{m.status}</strong>
                        </div>
                      </div>
                      {!isSelf && (
                        <div className="flex flex-wrap gap-1">
                          {m.status !== 'approved' && (
                            <form action={setMemberStatus}>
                              <input type="hidden" name="member_id" value={m.id} />
                              <input type="hidden" name="status" value="approved" />
                              <button type="submit" className="retro-btn text-[11px] px-2 py-1 font-bold">
                                approve
                              </button>
                            </form>
                          )}
                          {m.status !== 'rejected' && (
                            <form action={setMemberStatus}>
                              <input type="hidden" name="member_id" value={m.id} />
                              <input type="hidden" name="status" value="rejected" />
                              <button type="submit" className="retro-btn text-[11px] px-2 py-1">
                                reject
                              </button>
                            </form>
                          )}
                          {m.status !== 'banned' && (
                            <form action={setMemberStatus}>
                              <input type="hidden" name="member_id" value={m.id} />
                              <input type="hidden" name="status" value="banned" />
                              <button type="submit" className="retro-btn text-[11px] px-2 py-1">
                                ban
                              </button>
                            </form>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </section>

          <section className="retro-window">
            <div className="retro-titlebar">invite codes ({invites?.length ?? 0})</div>
            <div className="p-3 bg-[#f4efe4]">
              <AdminConsole invites={invites ?? []} />
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
