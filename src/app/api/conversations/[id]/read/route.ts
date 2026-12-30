import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { uuidSchema } from '@/lib/validation';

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

  let messageId: string | null = null;
  try {
    const body = (await request.json()) as { message_id?: string };
    if (body?.message_id && uuidSchema.safeParse(body.message_id).success) {
      messageId = body.message_id;
    }
  } catch {
    // Optional body
  }

  const { data: readAt, error } = await auth.supabase.rpc('mark_conversation_read', {
    p_conversation_id: id,
    p_message_id: messageId,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  return NextResponse.json({ ok: true, last_read_at: readAt });
}
