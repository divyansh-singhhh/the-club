import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';

export async function POST() {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const now = new Date().toISOString();
  const { error } = await auth.supabase
    .from('user_presence')
    .upsert(
      {
        user_id: auth.user.id,
        last_seen_at: now,
        updated_at: now,
      },
      { onConflict: 'user_id' }
    );

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, last_seen_at: now });
}
