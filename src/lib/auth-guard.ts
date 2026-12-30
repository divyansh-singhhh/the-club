import { redirect } from 'next/navigation';
import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export interface Profile {
  id: string;
  email?: string;
  username: string;
  display_name: string;
  role: 'admin' | 'member';
  status: 'pending' | 'approved' | 'rejected' | 'banned';
  bio: string | null;
  avatar_url: string | null;
  avatar_path?: string | null;
  approved_at: string | null;
  created_at: string;
}

const PROFILE_SAFE_COLUMNS =
  'id, username, display_name, role, status, bio, avatar_url, avatar_path, approved_at, created_at';

export async function requireApprovedMember(): Promise<{
  user: { id: string; email?: string };
  profile: Profile;
}> {
  const supabase = await createClient();

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select(PROFILE_SAFE_COLUMNS)
    .eq('id', user.id)
    .single<Omit<Profile, 'email'>>();

  if (profileError || !profile) {
    redirect('/pending');
  }

  if (profile.status === 'banned' || profile.status === 'rejected') {
    redirect('/pending?state=' + profile.status);
  }

  if (profile.status !== 'approved') {
    redirect('/pending');
  }

  return {
    user: { id: user.id, email: user.email },
    profile: { ...profile, email: user.email },
  };
}

export async function requireAdmin() {
  const session = await requireApprovedMember();
  if (session.profile.role !== 'admin') {
    redirect('/');
  }
  return session;
}

export type ApiAuthResult =
  | {
      ok: true;
      supabase: Awaited<ReturnType<typeof createClient>>;
      user: { id: string; email?: string };
      profile: Profile;
    }
  | {
      ok: false;
      response: NextResponse;
    };

/**
 * Auth guard for Route Handlers — returns JSON 401/403 instead of redirecting.
 */
export async function requireApprovedApiUser(): Promise<ApiAuthResult> {
  const supabase = await createClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      response: NextResponse.json({ error: 'Authentication required' }, { status: 401 }),
    };
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select(PROFILE_SAFE_COLUMNS)
    .eq('id', user.id)
    .single<Omit<Profile, 'email'>>();

  if (profileError || !profile || profile.status !== 'approved') {
    return {
      ok: false,
      response: NextResponse.json(
        { error: 'Approved club membership required' },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true,
    supabase,
    user: { id: user.id, email: user.email },
    profile: { ...profile, email: user.email },
  };
}
