export const instant = false;

import Link from 'next/link';
import { requireApprovedMember } from '@/lib/auth-guard';

export default async function MemberShrinePage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;
  const { profile } = await requireApprovedMember();

  return (
    <div className="min-h-screen py-6 px-4">
      <div className="max-w-4xl mx-auto retro-window lace-edge">
        <header className="border-b border-[#26201a] bg-[#d6cec0] px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <h1 className="font-gothic text-3xl leading-none">@{username}</h1>
            <p className="text-[11px] text-[#5e5548] mt-1">
              member shrine · signed in as {profile.display_name}
            </p>
          </div>
          <Link href="/members" className="retro-btn text-xs">
            all members
          </Link>
        </header>
        <div className="p-5 text-xs sm:text-sm text-[#5e5548]">
          Shrine profile for <strong>@{username}</strong> is ready for DB queries.
        </div>
      </div>
    </div>
  );
}
