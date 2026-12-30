'use client';

import { useMemo } from 'react';

interface AvatarProps {
  name: string;
  src?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  online?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-6 h-6 text-[10px]',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-20 h-20 text-2xl',
};

const DOT_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-2 h-2 right-0 bottom-0',
  sm: 'w-2.5 h-2.5 right-0 bottom-0',
  md: 'w-2.5 h-2.5 right-0 bottom-0',
  lg: 'w-3 h-3 right-0.5 bottom-0.5',
  xl: 'w-4 h-4 right-1 bottom-1',
};

const MONOGRAM_TINTS = [
  'bg-[#e9dcc9] text-[#5c0d0d]',
  'bg-[#e6d5d5] text-[#6b1111]',
  'bg-[#dce0d1] text-[#3a281d]',
  'bg-[#dfd8e6] text-[#4b1a3d]',
  'bg-[#e9dfd1] text-[#612714]',
];

export default function Avatar({
  name,
  src,
  size = 'md',
  online,
  className = '',
}: AvatarProps) {
  const { initials, tint } = useMemo(() => {
    const clean = (name || '?').trim();
    const parts = clean.split(/\s+/).filter(Boolean);
    const chars =
      parts.length >= 2
        ? `${parts[0][0]}${parts[1][0]}`
        : clean.slice(0, 2);
    let hash = 0;
    for (let i = 0; i < clean.length; i += 1) {
      hash = (hash * 31 + clean.charCodeAt(i)) % MONOGRAM_TINTS.length;
    }
    return {
      initials: chars.toUpperCase(),
      tint: MONOGRAM_TINTS[Math.abs(hash) % MONOGRAM_TINTS.length],
    };
  }, [name]);

  return (
    <div className={`relative inline-flex shrink-0 ${className}`}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={name}
          className={`${SIZE_CLASSES[size]} rounded-full object-cover border border-[#26201a] bg-[#fbf8f1]`}
        />
      ) : (
        <div
          aria-label={name}
          className={`${SIZE_CLASSES[size]} ${tint} rounded-full border border-[#26201a] flex items-center justify-center font-bold select-none`}
        >
          {initials}
        </div>
      )}
      {online !== undefined && (
        <span
          title={online ? 'Online' : 'Offline'}
          className={`absolute ${DOT_CLASSES[size]} rounded-full border border-[#fbf8f1] ${
            online ? 'bg-[#2f7d4d]' : 'bg-[#9b9082]'
          }`}
        />
      )}
    </div>
  );
}
