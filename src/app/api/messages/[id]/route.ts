import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { editMessageSchema, uuidSchema } from '@/lib/validation';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid message ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = editMessageSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid message text' },
      { status: 400 }
    );
  }

  const { data, error } = await auth.supabase
    .from('messages')
    .update({
      body: parsed.data.body,
      edited_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('sender_id', auth.user.id)
    .is('deleted_at', null)
    .select('id, body, edited_at')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: 'Message not found or not editable' }, { status: 404 });
  }

  return NextResponse.json({ message: data });
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid message ID' }, { status: 400 });
  }

  // Fetch attachments first so private storage files are cleaned up on delete
  const { data: attachments } = await auth.supabase
    .from('message_attachments')
    .select('id, bucket, storage_path, uploader_id')
    .eq('message_id', id);

  const { data, error } = await auth.supabase
    .from('messages')
    .update({
      body: null,
      music_meta: null,
      deleted_at: new Date().toISOString(),
    })
    .eq('id', id)
    .eq('sender_id', auth.user.id)
    .is('deleted_at', null)
    .select('id, deleted_at')
    .maybeSingle();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
  if (!data) {
    return NextResponse.json({ error: 'Message not found or not owned by you' }, { status: 404 });
  }

  // Clean up attached storage objects best-effort
  if (attachments && attachments.length > 0) {
    const byBucket = new Map<string, string[]>();
    for (const att of attachments) {
      if (att.uploader_id !== auth.user.id) continue;
      const list = byBucket.get(att.bucket) ?? [];
      list.push(att.storage_path);
      byBucket.set(att.bucket, list);
    }
    await Promise.all([
      ...Array.from(byBucket.entries()).map(([bucket, paths]) =>
        auth.supabase.storage.from(bucket).remove(paths)
      ),
      auth.supabase.from('message_attachments').delete().eq('message_id', id),
    ]);
  }

  return NextResponse.json({ message: data });
}
