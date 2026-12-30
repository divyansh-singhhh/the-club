export const instant = false;

import Link from 'next/link';
import { redeemInviteAndSignUp, signInWithEmail } from '@/app/actions';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; invite?: string }>;
}) {
  const params = await searchParams;

  return (
    <div className="min-h-screen py-8 px-4 flex items-center">
      <div className="max-w-3xl w-full mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="font-gothic text-3xl sm:text-4xl leading-none">the-club</h1>
            <p className="text-[11px] club-muted mt-1">
              invite-only · 15-member max · admin approval required
            </p>
          </div>
          <Link href="/" className="retro-btn text-xs px-3 py-1.5">
            home
          </Link>
        </header>

        {params.error && (
          <div className="mx-4 mt-4 border border-[#9a4a46] bg-[#f4dedc] px-3 py-2 rounded text-xs">
            {params.error}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 p-4">
          <section className="retro-window flex flex-col bg-[#fbf8f1]">
            <div className="retro-titlebar">member sign in</div>
            <form action={signInWithEmail} className="p-4 space-y-3 text-xs bg-[#fbf8f1] flex-1 flex flex-col">
              <div>
                <label className="block mb-1 font-bold" htmlFor="login-email">
                  email
                </label>
                <input
                  id="login-email"
                  name="email"
                  type="email"
                  required
                  className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2.5"
                />
              </div>
              <div>
                <label className="block mb-1 font-bold" htmlFor="login-password">
                  password
                </label>
                <input
                  id="login-password"
                  name="password"
                  type="password"
                  required
                  className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2.5"
                />
              </div>
              <button type="submit" className="retro-btn w-full font-bold py-2.5 mt-auto">
                enter the club
              </button>
            </form>
          </section>

          <section className="retro-window flex flex-col bg-[#fbf8f1]">
            <div className="retro-titlebar">redeem invite</div>
            <form action={redeemInviteAndSignUp} className="p-4 space-y-3 text-xs bg-[#fbf8f1] flex-1 flex flex-col">
              <div>
                <label className="block mb-1 font-bold" htmlFor="invite-code">
                  invite code
                </label>
                <input
                  id="invite-code"
                  name="code"
                  type="text"
                  defaultValue={params.invite ?? ''}
                  required
                  className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2.5 font-mono"
                />
              </div>
              <div>
                <label className="block mb-1 font-bold" htmlFor="signup-email">
                  email
                </label>
                <input
                  id="signup-email"
                  name="email"
                  type="email"
                  required
                  className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2.5"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block mb-1 font-bold" htmlFor="signup-username">
                    username
                  </label>
                  <input
                    id="signup-username"
                    name="username"
                    type="text"
                    required
                    minLength={3}
                    maxLength={24}
                    pattern="[a-z0-9_]{3,24}"
                    title="3-24 lowercase letters, numbers, or underscores"
                    className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2.5"
                  />
                </div>
                <div>
                  <label className="block mb-1 font-bold" htmlFor="signup-display">
                    display name
                  </label>
                  <input
                    id="signup-display"
                    name="display_name"
                    type="text"
                    maxLength={40}
                    className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2.5"
                  />
                </div>
              </div>
              <div>
                <label className="block mb-1 font-bold" htmlFor="signup-password">
                  password (8+ chars)
                </label>
                <input
                  id="signup-password"
                  name="password"
                  type="password"
                  required
                  minLength={8}
                  className="w-full border border-[#26201a] bg-[#fffdf8] px-2.5 py-2.5"
                />
              </div>
              <button type="submit" className="retro-btn w-full font-bold py-2.5 mt-auto">
                request membership
              </button>
            </form>
          </section>
        </div>

        <footer className="border-t border-[#d6cec0] px-4 py-2 text-[10px] club-muted text-center">
          Protected with TLS in transit, Supabase Row Level Security &amp; private media storage (not E2EE).
        </footer>
      </div>
    </div>
  );
}
