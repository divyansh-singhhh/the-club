import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';

export interface Profile {
  id: string;
  email: string;
  username: string;
  display_name: string;
  role: 'admin' | 'member';
  status: 'pending' | 'approved' | 'rejected' | 'banned';
  bio: string | null;
  avatar_url: string | null;
  approved_at: string | null;
  created_at: string;
}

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
    console.log('AUTH_GUARD: no user', authError);
    redirect('/login');
  }

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single<Profile>();


  if (profileError || !profile) {
    redirect('/pending');
  }

  if (profile.status === 'banned' || profile.status === 'rejected') {
    redirect('/pending?state=' + profile.status);
  }

  if (profile.status !== 'approved') {
    redirect('/pending');
  }

  return { user, profile };
}

export async function requireAdmin() {
  const session = await requireApprovedMember();
  if (session.profile.role !== 'admin') {
    redirect('/');
  }
  return session;
}
