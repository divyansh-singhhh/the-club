import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { createConversationSchema } from '@/lib/validation';

export async function GET() {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const { data, error } = await auth.supabase.rpc('get_conversation_summaries');
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ conversations: data ?? [] });
}

export async function POST(request: Request) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  const parsed = createConversationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Invalid conversation payload' },
      { status: 400 }
    );
  }

  if (parsed.data.type === 'dm') {
    const { data: convId, error } = await auth.supabase.rpc('get_or_create_dm', {
      p_other_user_id: parsed.data.other_user_id,
    });
    if (error || !convId) {
      return NextResponse.json(
        { error: error?.message || 'Could not start DM' },
        { status: 400 }
      );
    }
    return NextResponse.json({ id: convId }, { status: 201 });
  }

  const { data: convId, error } = await auth.supabase.rpc('create_group_conversation', {
    p_title: parsed.data.title,
    p_member_ids: parsed.data.member_ids,
  });
  if (error || !convId) {
    return NextResponse.json(
      { error: error?.message || 'Could not create group' },
      { status: 400 }
    );
  }
  return NextResponse.json({ id: convId }, { status: 201 });
}
