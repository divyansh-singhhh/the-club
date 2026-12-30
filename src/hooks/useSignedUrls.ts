'use client';

import { useEffect, useState } from 'react';

/**
 * Fetches and caches short-lived signed URLs for private avatars or gallery items.
 */
export function useSignedUrls({
  avatarPaths = [],
  galleryIds = [],
}: {
  avatarPaths?: string[];
  galleryIds?: string[];
}) {
  const [avatarMap, setAvatarMap] = useState<Record<string, string>>({});
  const [galleryMap, setGalleryMap] = useState<Record<string, string>>({});

  const avatarKey = Array.from(new Set(avatarPaths.filter(Boolean))).sort().join('|');
  const galleryKey = Array.from(new Set(galleryIds.filter(Boolean))).sort().join('|');

  useEffect(() => {
    if (!avatarKey && !galleryKey) return;
    let cancelled = false;

    const load = async () => {
      try {
        const res = await fetch('/api/media/signed-url', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            avatar_paths: avatarKey ? avatarKey.split('|') : [],
            gallery_ids: galleryKey ? galleryKey.split('|') : [],
          }),
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          avatars?: Record<string, string>;
          gallery?: Record<string, string>;
        };
        if (cancelled) return;
        if (data.avatars) setAvatarMap((prev) => ({ ...prev, ...data.avatars }));
        if (data.gallery) setGalleryMap((prev) => ({ ...prev, ...data.gallery }));
      } catch {
        // Non-fatal
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [avatarKey, galleryKey]);

  return { avatarMap, galleryMap };
}
