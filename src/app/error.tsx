'use client';

import Link from 'next/link';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full retro-window lace-edge">
        <div className="retro-titlebar">something tripped</div>
        <div className="p-5 space-y-3 bg-[#fbf8f1] text-xs">
          <p className="font-bold text-sm">We hit an unexpected snag.</p>
          <p className="club-muted break-words">{error.message || 'Please try again.'}</p>
          <div className="flex gap-2 pt-1">
            <button type="button" onClick={reset} className="retro-btn px-3 py-1.5 font-bold">
              try again
            </button>
            <Link href="/" className="retro-btn px-3 py-1.5">
              back home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
