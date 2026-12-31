import { Loader2 } from 'lucide-react';

type RouteLoaderProps = {
  title: string;
  code: string;
  subtitle: string;
  accent?: 'blue' | 'pink' | 'crimson';
};

const ACCENTS = {
  blue: {
    bar: 'from-[#4a8fe7] via-[#e6ecf5] to-[#4a8fe7]',
    tag: 'text-[#4a8fe7] border-[#4a8fe7]/60 bg-[#4a8fe7]/10',
    shadow: '6px 6px 0 #4a8fe7',
  },
  pink: {
    bar: 'from-[#f26ca7] via-[#e6ecf5] to-[#f26ca7]',
    tag: 'text-[#f26ca7] border-[#f26ca7]/60 bg-[#f26ca7]/10',
    shadow: '6px 6px 0 #f26ca7',
  },
  crimson: {
    bar: 'from-[#5c1922] via-[#f26ca7] to-[#4a8fe7]',
    tag: 'text-[#f26ca7] border-[#5c1922] bg-[#5c1922]/30',
    shadow: '6px 6px 0 #5c1922',
  },
};

export default function RouteLoader({
  title,
  code,
  subtitle,
  accent = 'blue',
}: RouteLoaderProps) {
  const style = ACCENTS[accent];

  return (
    <div className="vault-backdrop min-h-screen flex items-center justify-center px-4">
      <div
        className="w-full max-w-sm border-2 border-[#2c2119] bg-[#131a2e] p-6 space-y-4"
        style={{ boxShadow: style.shadow }}
      >
        <div className="flex items-center justify-between border-b border-dashed border-[#23304f] pb-2 font-mono text-[10px] uppercase tracking-[0.2em]">
          <span className={`border px-1.5 py-0.5 font-bold ${style.tag}`}>
            {code}
          </span>
          <span className="flex items-center gap-1.5 text-[#7b88a8]">
            <Loader2 className="h-3 w-3 animate-spin" />
            <span>loading</span>
          </span>
        </div>

        <div className="text-center space-y-1 py-2">
          <h1
            className="text-4xl sm:text-5xl tracking-wider text-[#f4ead2]"
            style={{ fontFamily: 'var(--font-gothic)' }}
          >
            {title}
          </h1>
          <p
            className="text-[11px] uppercase tracking-[0.22em] text-[#7b88a8]"
            style={{ fontFamily: 'var(--font-mono)' }}
          >
            {subtitle}
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="h-2.5 w-full border border-[#23304f] bg-[#0c101c] overflow-hidden">
            <div className={`h-full w-2/3 bg-gradient-to-r ${style.bar} animate-pulse`} />
          </div>
          <div className="flex justify-between font-mono text-[9px] uppercase tracking-widest text-[#7b88a8]">
            <span>the-club</span>
            <span>syncing...</span>
          </div>
        </div>
      </div>
    </div>
  );
}
