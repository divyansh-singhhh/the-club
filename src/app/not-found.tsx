import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="max-w-md w-full retro-window lace-edge">
        <div className="retro-titlebar">404 // missing room</div>
        <div className="p-6 text-center space-y-3 bg-[#fbf8f1] text-xs">
          <h1 className="font-gothic text-4xl">not found</h1>
          <p className="club-muted">That page or member shrine doesn&apos;t exist in the club.</p>
          <Link href="/" className="retro-btn inline-block px-4 py-1.5 font-bold">
            return home
          </Link>
        </div>
      </div>
    </div>
  );
}
