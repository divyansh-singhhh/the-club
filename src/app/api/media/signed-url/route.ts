import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { signedReadRequestSchema } from '@/lib/validation';

const SIGNED_READ_TTL_SECONDS = 900; // 15 minutes

export async function POST(request: Request) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = signedReadRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid signed URL request' }, { status: 400 });
  }

  const { attachment_ids = [], avatar_paths = [], gallery_ids = [], download = false } =
    parsed.data;

  const attachments: Record<string, string> = {};
  const avatars: Record<string, string> = {};
  const gallery: Record<string, string> = {};

  if (attachment_ids.length > 0) {
    // RLS ensures caller only sees attachments from conversations they belong to
    const { data: rows } = await auth.supabase
      .from('message_attachments')
      .select('id, bucket, storage_path, file_name')
      .in('id', attachment_ids);

    for (const row of rows ?? []) {
      const { data: signed } = await auth.supabase.storage
        .from(row.bucket)
        .createSignedUrl(
          row.storage_path,
          SIGNED_READ_TTL_SECONDS,
          download ? { download: row.file_name } : undefined
        );
      if (signed?.signedUrl) {
        attachments[row.id] = signed.signedUrl;
      }
    }
  }

  if (avatar_paths.length > 0) {
    const safePaths = avatar_paths.filter((p) => !p.includes('..') && !p.startsWith('/'));
    if (safePaths.length > 0) {
      const { data: signedList } = await auth.supabase.storage
        .from('avatars')
        .createSignedUrls(safePaths, SIGNED_READ_TTL_SECONDS);
      for (const item of signedList ?? []) {
        if (item.path && item.signedUrl) avatars[item.path] = item.signedUrl;
      }
    }
  }

  if (gallery_ids.length > 0) {
    const { data: rows } = await auth.supabase
      .from('gallery_items')
      .select('id, storage_path')
      .in('id', gallery_ids)
      .not('storage_path', 'is', null);

    const paths = (rows ?? [])
      .map((r) => r.storage_path)
      .filter((p): p is string => typeof p === 'string');

    if (paths.length > 0) {
      const { data: signedList } = await auth.supabase.storage
        .from('gallery-media')
        .createSignedUrls(paths, SIGNED_READ_TTL_SECONDS);

      const pathToUrl = new Map<string, string>();
      for (const item of signedList ?? []) {
        if (item.path && item.signedUrl) pathToUrl.set(item.path, item.signedUrl);
      }
      for (const row of rows ?? []) {
        if (row.storage_path && pathToUrl.has(row.storage_path)) {
          gallery[row.id] = pathToUrl.get(row.storage_path)!;
        }
      }
    }
  }

  return NextResponse.json({ attachments, avatars, gallery });
}
