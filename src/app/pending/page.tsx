export const instant = false;

import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { signOutAction } from '@/app/actions';

export default async function PendingPage({
  searchParams,
}: {
  searchParams: Promise<{ state?: string }>;
}) {
  const params = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let status = params.state || 'pending';
  let displayName = user?.email || 'traveler';

  if (user) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('display_name, status')
      .eq('id', user.id)
      .maybeSingle();

    if (profile?.status) status = profile.status;
    if (profile?.display_name) displayName = profile.display_name;
  }

  return (
    <div className="min-h-screen py-10 px-4">
      <div className="max-w-xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3">
          <h1 className="font-gothic text-3xl leading-none">the-club</h1>
          <p className="text-[11px] text-[#5e5548] mt-1">gatehouse waiting room</p>
        </header>

        <div className="p-5 space-y-4 text-xs sm:text-sm">
          <p>
            Signed in as <strong>{displayName}</strong>.
          </p>

          {status === 'banned' || status === 'rejected' ? (
            <p className="text-[#9a4a46] font-bold">
              Your membership status is currently <strong>{status}</strong>. Contact the admin if you think this is a mistake.
            </p>
          ) : (
            <p>
              Your account is <strong>pending</strong> admin approval (15-member cap). Once approved, refresh this page to enter.
            </p>
          )}

          <div className="flex flex-wrap gap-2 pt-2">
            <Link href="/" className="retro-btn text-xs">
              check entry
            </Link>
            <form action={signOutAction}>
              <button type="submit" className="retro-btn text-xs">
                log out
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
