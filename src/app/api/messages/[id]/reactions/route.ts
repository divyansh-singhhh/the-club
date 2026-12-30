import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { reactionSchema, uuidSchema } from '@/lib/validation';

export async function POST(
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

  const parsed = reactionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid emoji' }, { status: 400 });
  }

  const emoji = parsed.data.emoji;

  // Check if reaction already exists to toggle cleanly
  const { data: existing } = await auth.supabase
    .from('message_reactions')
    .select('message_id')
    .eq('message_id', id)
    .eq('user_id', auth.user.id)
    .eq('emoji', emoji)
    .maybeSingle();

  if (existing) {
    const { error } = await auth.supabase
      .from('message_reactions')
      .delete()
      .eq('message_id', id)
      .eq('user_id', auth.user.id)
      .eq('emoji', emoji);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json({ active: false, emoji });
  }

  const { error } = await auth.supabase.from('message_reactions').insert({
    message_id: id,
    user_id: auth.user.id,
    emoji,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }

  return NextResponse.json({ active: true, emoji }, { status: 201 });
}
