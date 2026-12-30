import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';

export async function GET() {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const [membersRes, presenceRes] = await Promise.all([
    auth.supabase
      .from('profiles')
      .select('id, username, display_name, role, bio, avatar_url, avatar_path, created_at')
      .eq('status', 'approved')
      .order('display_name', { ascending: true }),
    auth.supabase.from('user_presence').select('user_id, last_seen_at'),
  ]);

  if (membersRes.error) {
    return NextResponse.json({ error: membersRes.error.message }, { status: 500 });
  }

  const presenceMap = new Map<string, string>();
  for (const p of presenceRes.data ?? []) {
    presenceMap.set(p.user_id, p.last_seen_at);
  }

  const members = (membersRes.data ?? []).map((m) => ({
    ...m,
    last_seen_at: presenceMap.get(m.id) ?? null,
  }));

  return NextResponse.json({ members });
}
