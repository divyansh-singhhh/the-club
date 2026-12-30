import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { uploadUrlRequestSchema } from '@/lib/validation';
import { buildStoragePath, sanitizeFileName, validateMediaForBucket } from '@/lib/media/validate';

export async function POST(request: Request) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = uploadUrlRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid upload request' },
      { status: 400 }
    );
  }

  const { bucket, conversation_id, mime_type, size_bytes, file_name } = parsed.data;
  const validation = validateMediaForBucket(bucket, mime_type, size_bytes);
  if (!validation.ok || !validation.extension || !validation.kind) {
    return NextResponse.json({ error: validation.error || 'File not allowed' }, { status: 400 });
  }

  let storagePath: string;

  if (bucket === 'chat-media' || bucket === 'chat-audio') {
    if (!conversation_id) {
      return NextResponse.json({ error: 'conversation_id is required' }, { status: 400 });
    }
    const { data: membership } = await auth.supabase
      .from('conversation_members')
      .select('conversation_id')
      .eq('conversation_id', conversation_id)
      .eq('user_id', auth.user.id)
      .maybeSingle();

    if (!membership) {
      return NextResponse.json({ error: 'Not authorized for this conversation' }, { status: 403 });
    }

    storagePath = buildStoragePath([conversation_id, auth.user.id], validation.extension);
  } else {
    // avatars & gallery-media are always scoped to <user_id>/<uuid>.<ext>
    storagePath = buildStoragePath([auth.user.id], validation.extension);
  }

  const { data, error } = await auth.supabase.storage
    .from(bucket)
    .createSignedUploadUrl(storagePath);

  if (error || !data) {
    return NextResponse.json(
      { error: error?.message || 'Could not create upload URL' },
      { status: 500 }
    );
  }

  return NextResponse.json({
    bucket,
    storage_path: storagePath,
    signed_url: data.signedUrl,
    token: data.token,
    kind: validation.kind,
    file_name: sanitizeFileName(file_name),
  });
}
