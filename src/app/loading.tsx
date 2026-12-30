export default function Loading() {
  return (
    <div className="min-h-screen py-8 px-4">
      <div className="max-w-[1280px] mx-auto retro-window lace-edge p-6 space-y-4">
        <div className="h-10 w-48 rounded bg-[#d6cec0] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-[210px_1fr] gap-4">
          <div className="h-64 rounded bg-[#e6dfd1] animate-pulse" />
          <div className="space-y-3">
            <div className="h-28 rounded bg-[#e6dfd1] animate-pulse" />
            <div className="h-48 rounded bg-[#e6dfd1] animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
