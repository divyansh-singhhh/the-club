import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { uuidSchema } from '@/lib/validation';
import type { AttachmentRecord, MusicMetadata } from '@/lib/chat/types';

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 });
  }

  const { data: membership } = await auth.supabase
    .from('conversation_members')
    .select('conversation_id')
    .eq('conversation_id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  }

  const [attachmentsRes, musicRes] = await Promise.all([
    auth.supabase
      .from('message_attachments')
      .select('*')
      .eq('conversation_id', id)
      .order('created_at', { ascending: false })
      .limit(100),
    auth.supabase
      .from('messages')
      .select('id, sender_id, music_meta, created_at')
      .eq('conversation_id', id)
      .eq('kind', 'music')
      .is('deleted_at', null)
      .not('music_meta', 'is', null)
      .order('created_at', { ascending: false })
      .limit(50),
  ]);

  const rawAttachments = (attachmentsRes.data ?? []) as AttachmentRecord[];
  const imagePaths = rawAttachments.filter((a) => a.bucket === 'chat-media').map((a) => a.storage_path);
  const audioPaths = rawAttachments.filter((a) => a.bucket === 'chat-audio').map((a) => a.storage_path);

  const [imgSigned, audSigned] = await Promise.all([
    imagePaths.length > 0
      ? auth.supabase.storage.from('chat-media').createSignedUrls(imagePaths, 900)
      : Promise.resolve({ data: [] }),
    audioPaths.length > 0
      ? auth.supabase.storage.from('chat-audio').createSignedUrls(audioPaths, 900)
      : Promise.resolve({ data: [] }),
  ]);

  const signedMap = new Map<string, string>();
  for (const item of [...(imgSigned.data ?? []), ...(audSigned.data ?? [])]) {
    if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
  }

  const hydrated = rawAttachments.map((a) => ({
    ...a,
    signedUrl: signedMap.get(a.storage_path),
  }));

  return NextResponse.json({
    images: hydrated.filter((a) => a.kind === 'image'),
    audio: hydrated.filter((a) => a.kind === 'audio'),
    music: (musicRes.data ?? []).map((m) => ({
      id: m.id,
      sender_id: m.sender_id,
      music_meta: m.music_meta as MusicMetadata,
      created_at: m.created_at,
    })),
  });
}
