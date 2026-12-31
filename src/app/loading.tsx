export default function Loading() {
  return (
    <div className="vault-backdrop min-h-screen py-0 lg:py-7 px-0 lg:px-5">
      <div className="max-w-[1340px] mx-auto card-lace lace-edge overflow-hidden chrome-bevel">
        <div className="tape-strip" aria-hidden="true" />
        <div className="border-b-2 border-[#2c2119] bg-[#121624] text-[#e6ecf5] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.22em] flex items-center justify-between">
          <span className="text-[#f26ca7] animate-pulse">loading.route...</span>
          <span className="text-[#4a8fe7]">fetching</span>
        </div>
        <div className="p-6 sm:p-10 space-y-5 bg-[#f1e9d8]">
          <div className="h-14 w-64 bg-[#d8cbb5] border-2 border-[#2c2119]/40 animate-pulse" />
          <div className="grid grid-cols-1 lg:grid-cols-[250px_1fr_320px] gap-5">
            <div className="h-72 bg-[#e4d8c1] border-2 border-[#2c2119]/30 animate-pulse" />
            <div className="space-y-4">
              <div className="h-32 bg-[#fffdf8] border-2 border-[#2c2119]/30 animate-pulse" />
              <div className="h-44 bg-[#fffdf8] border-2 border-[#2c2119]/30 animate-pulse" />
            </div>
            <div className="h-72 bg-[#e4d8c1] border-2 border-[#2c2119]/30 animate-pulse" />
          </div>
        </div>
      </div>
    </div>
  );
}
