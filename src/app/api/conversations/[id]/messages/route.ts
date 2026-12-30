import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { sendMessageSchema, uuidSchema } from '@/lib/validation';
import { extractFirstUrl, parseMusicUrl } from '@/lib/music/parser';
import { resolveMusicMetadata } from '@/lib/music/resolve';
import { validateMediaForBucket, sanitizeFileName } from '@/lib/media/validate';
import type { AttachmentRecord, MessageRecord, ReactionRecord } from '@/lib/chat/types';

const DEFAULT_PAGE_SIZE = 40;
const MAX_PAGE_SIZE = 60;

async function hydrateMessages(
  supabase: Awaited<ReturnType<typeof import('@/lib/supabase/server').createClient>>,
  rawMessages: Array<Record<string, unknown>>
): Promise<MessageRecord[]> {
  if (rawMessages.length === 0) return [];

  const messageIds = rawMessages.map((m) => String(m.id));
  const senderIds = Array.from(new Set(rawMessages.map((m) => String(m.sender_id))));
  const replyIds = Array.from(
    new Set(rawMessages.map((m) => m.reply_to_id).filter((id): id is string => typeof id === 'string'))
  );

  const [sendersRes, attachmentsRes, reactionsRes, repliesRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, username, display_name, avatar_path, avatar_url')
      .in('id', senderIds),
    supabase
      .from('message_attachments')
      .select('*')
      .in('message_id', messageIds)
      .order('created_at', { ascending: true }),
    supabase
      .from('message_reactions')
      .select('message_id, user_id, emoji, created_at')
      .in('message_id', messageIds),
    replyIds.length > 0
      ? supabase
          .from('messages')
          .select('id, sender_id, body, kind, deleted_at')
          .in('id', replyIds)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
  ]);

  const senderMap = new Map<string, MessageRecord['sender']>();
  for (const s of sendersRes.data ?? []) {
    senderMap.set(s.id, {
      id: s.id,
      username: s.username,
      display_name: s.display_name,
      avatar_path: s.avatar_path ?? null,
      avatar_url: s.avatar_url ?? null,
    });
  }

  const attachmentsByMsg = new Map<string, AttachmentRecord[]>();
  const allAttachments = (attachmentsRes.data ?? []) as AttachmentRecord[];

  // Sign URLs in batch per bucket for immediate preview
  const imagePaths = allAttachments.filter((a) => a.bucket === 'chat-media').map((a) => a.storage_path);
  const audioPaths = allAttachments.filter((a) => a.bucket === 'chat-audio').map((a) => a.storage_path);
  const signedMap = new Map<string, string>();

  const [imgSigned, audSigned] = await Promise.all([
    imagePaths.length > 0
      ? supabase.storage.from('chat-media').createSignedUrls(imagePaths, 900)
      : Promise.resolve({ data: [] }),
    audioPaths.length > 0
      ? supabase.storage.from('chat-audio').createSignedUrls(audioPaths, 900)
      : Promise.resolve({ data: [] }),
  ]);

  for (const item of imgSigned.data ?? []) {
    if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
  }
  for (const item of audSigned.data ?? []) {
    if (item.path && item.signedUrl) signedMap.set(item.path, item.signedUrl);
  }

  for (const att of allAttachments) {
    const list = attachmentsByMsg.get(att.message_id) ?? [];
    list.push({
      ...att,
      signedUrl: signedMap.get(att.storage_path),
    });
    attachmentsByMsg.set(att.message_id, list);
  }

  const reactionsByMsg = new Map<string, ReactionRecord[]>();
  for (const r of (reactionsRes.data ?? []) as ReactionRecord[]) {
    const list = reactionsByMsg.get(r.message_id) ?? [];
    list.push(r);
    reactionsByMsg.set(r.message_id, list);
  }

  const replyMap = new Map<string, MessageRecord['reply_preview']>();
  for (const rep of (repliesRes.data ?? []) as Array<Record<string, unknown>>) {
    const sId = String(rep.sender_id);
    const sender = senderMap.get(sId);
    replyMap.set(String(rep.id), {
      id: String(rep.id),
      sender_id: sId,
      sender_name: sender?.display_name || 'member',
      body: rep.deleted_at ? null : (rep.body as string | null),
      kind: rep.kind as MessageRecord['kind'],
      deleted_at: (rep.deleted_at as string | null) ?? null,
    });
  }

  return rawMessages.map((m) => {
    const id = String(m.id);
    const senderId = String(m.sender_id);
    const replyToId = (m.reply_to_id as string | null) ?? null;
    return {
      id,
      conversation_id: String(m.conversation_id),
      sender_id: senderId,
      body: (m.body as string | null) ?? null,
      kind: (m.kind as MessageRecord['kind']) || 'text',
      reply_to_id: replyToId,
      music_meta: (m.music_meta as MessageRecord['music_meta']) ?? null,
      client_nonce: (m.client_nonce as string | null) ?? null,
      edited_at: (m.edited_at as string | null) ?? null,
      deleted_at: (m.deleted_at as string | null) ?? null,
      created_at: String(m.created_at),
      sender: senderMap.get(senderId),
      reply_preview: replyToId ? replyMap.get(replyToId) ?? null : null,
      attachments: attachmentsByMsg.get(id) ?? [],
      reactions: reactionsByMsg.get(id) ?? [],
      deliveryStatus: 'sent',
    };
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 });
  }

  const { searchParams } = new URL(request.url);
  const before = searchParams.get('before');
  const after = searchParams.get('after');
  const queryText = searchParams.get('q')?.trim();
  const limitRaw = Number.parseInt(searchParams.get('limit') || String(DEFAULT_PAGE_SIZE), 10);
  const limit = Math.min(Math.max(Number.isFinite(limitRaw) ? limitRaw : DEFAULT_PAGE_SIZE, 1), MAX_PAGE_SIZE);

  // Verify membership explicitly before querying
  const { data: membership } = await auth.supabase
    .from('conversation_members')
    .select('conversation_id')
    .eq('conversation_id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: 'Conversation not found' }, { status: 404 });
  }

  let query = auth.supabase
    .from('messages')
    .select('*')
    .eq('conversation_id', id);

  if (queryText) {
    const safePattern = queryText.replace(/[%_,]/g, '');
    query = query
      .is('deleted_at', null)
      .ilike('body', `%${safePattern}%`)
      .order('created_at', { ascending: false })
      .limit(30);
  } else if (after && !Number.isNaN(Date.parse(after))) {
    query = query.gt('created_at', after).order('created_at', { ascending: true }).limit(limit);
  } else if (before && !Number.isNaN(Date.parse(before))) {
    query = query
      .lt('created_at', before)
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit + 1);
  } else {
    query = query
      .order('created_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(limit + 1);
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const rows = (data ?? []) as Array<Record<string, unknown>>;
  const hasMore = !queryText && !after && rows.length > limit;
  const trimmed = hasMore ? rows.slice(0, limit) : rows;
  const ordered = queryText || after ? trimmed : [...trimmed].reverse();

  const messages = await hydrateMessages(auth.supabase, ordered);
  const nextCursor =
    hasMore && messages.length > 0 ? messages[0].created_at : null;

  return NextResponse.json({ messages, hasMore, nextCursor });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 });
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = sendMessageSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid message payload' },
      { status: 400 }
    );
  }

  const { body, reply_to_id, client_nonce, music_url, attachments = [] } = parsed.data;
  const cleanBody = body?.trim() || null;

  if (!cleanBody && attachments.length === 0 && !music_url) {
    return NextResponse.json({ error: 'Message cannot be empty' }, { status: 400 });
  }

  // Verify conversation membership
  const { data: membership } = await auth.supabase
    .from('conversation_members')
    .select('conversation_id')
    .eq('conversation_id', id)
    .eq('user_id', auth.user.id)
    .maybeSingle();

  if (!membership) {
    return NextResponse.json({ error: 'Not a conversation member' }, { status: 403 });
  }

  // Idempotency check via client_nonce
  if (client_nonce) {
    const { data: existing } = await auth.supabase
      .from('messages')
      .select('*')
      .eq('sender_id', auth.user.id)
      .eq('client_nonce', client_nonce)
      .maybeSingle();

    if (existing) {
      const [hydrated] = await hydrateMessages(auth.supabase, [existing as Record<string, unknown>]);
      return NextResponse.json({ message: hydrated, deduplicated: true });
    }
  }

  // Validate reply target belongs to same conversation
  if (reply_to_id) {
    const { data: replyRow } = await auth.supabase
      .from('messages')
      .select('id')
      .eq('id', reply_to_id)
      .eq('conversation_id', id)
      .maybeSingle();
    if (!replyRow) {
      return NextResponse.json({ error: 'Reply target not found in this conversation' }, { status: 400 });
    }
  }

  // Validate attachment paths belong to this conversation and uploader
  for (const att of attachments) {
    const expectedPrefix = `${id}/${auth.user.id}/`;
    if (!att.storage_path.startsWith(expectedPrefix) || att.storage_path.includes('..')) {
      return NextResponse.json({ error: 'Invalid attachment storage path' }, { status: 403 });
    }
    const validation = validateMediaForBucket(att.bucket, att.mime_type, att.size_bytes);
    if (!validation.ok) {
      return NextResponse.json({ error: validation.error || 'Invalid attachment' }, { status: 400 });
    }
  }

  // Detect & resolve music metadata server-side when a supported music URL is explicitly passed or present in text
  const candidateMusicUrl = music_url || (cleanBody ? extractFirstUrl(cleanBody) : null);
  let musicMeta = null;
  if (candidateMusicUrl && parseMusicUrl(candidateMusicUrl)) {
    musicMeta = await resolveMusicMetadata(candidateMusicUrl);
  }

  let kind: MessageRecord['kind'] = 'text';
  if (attachments.some((a) => a.kind === 'image')) kind = 'media';
  else if (attachments.some((a) => a.kind === 'audio')) kind = 'audio';
  else if (musicMeta) kind = 'music';

  const { data: inserted, error: insertError } = await auth.supabase
    .from('messages')
    .insert({
      conversation_id: id,
      sender_id: auth.user.id,
      body: cleanBody,
      kind,
      reply_to_id: reply_to_id ?? null,
      music_meta: musicMeta,
      client_nonce: client_nonce ?? null,
    })
    .select('*')
    .single();

  if (insertError || !inserted) {
    return NextResponse.json(
      { error: insertError?.message || 'Failed to send message' },
      { status: 500 }
    );
  }

  if (attachments.length > 0) {
    const rows = attachments.map((att) => ({
      message_id: inserted.id,
      conversation_id: id,
      uploader_id: auth.user.id,
      kind: att.kind,
      bucket: att.bucket,
      storage_path: att.storage_path,
      mime_type: att.mime_type,
      size_bytes: att.size_bytes,
      width: att.width ?? null,
      height: att.height ?? null,
      duration_ms: att.duration_ms ?? null,
      file_name: sanitizeFileName(att.file_name),
    }));
    const { error: attError } = await auth.supabase.from('message_attachments').insert(rows);
    if (attError) {
      return NextResponse.json({ error: attError.message }, { status: 500 });
    }
  }

  const [hydrated] = await hydrateMessages(auth.supabase, [inserted as Record<string, unknown>]);
  return NextResponse.json({ message: hydrated }, { status: 201 });
}
