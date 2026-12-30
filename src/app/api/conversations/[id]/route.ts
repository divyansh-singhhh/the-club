import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { updateConversationSchema, uuidSchema } from '@/lib/validation';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return NextResponse.json({ error: 'Invalid conversation ID' }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = updateConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid update payload' },
      { status: 400 }
    );
  }

  const { is_pinned, is_muted, title } = parsed.data;

  if (is_pinned !== undefined || is_muted !== undefined) {
    const updates: Record<string, boolean> = {};
    if (is_pinned !== undefined) updates.is_pinned = is_pinned;
    if (is_muted !== undefined) updates.is_muted = is_muted;

    const { error } = await auth.supabase
      .from('conversation_members')
      .update(updates)
      .eq('conversation_id', id)
      .eq('user_id', auth.user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
  }

  if (title !== undefined) {
    const { error } = await auth.supabase
      .from('conversations')
      .update({ title, updated_at: new Date().toISOString() })
      .eq('id', id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
  }

  return NextResponse.json({ ok: true });
}
