'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdmin, requireApprovedMember } from '@/lib/auth-guard';

export async function signInWithEmail(formData: FormData) {
  const email = String(formData.get('email') || '').trim();
  const password = String(formData.get('password') || '');

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    redirect('/login?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/', 'layout');
  redirect('/');
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath('/', 'layout');
  redirect('/login');
}

export async function redeemInviteAndSignUp(formData: FormData) {
  const code = String(formData.get('code') || '').trim();
  const email = String(formData.get('email') || '').trim().toLowerCase();
  const password = String(formData.get('password') || '');
  const username = String(formData.get('username') || '').trim().toLowerCase();
  const displayName = String(formData.get('display_name') || username).trim();

  if (!code || !email || !password || !username) {
    redirect('/login?error=' + encodeURIComponent('All fields are required.'));
  }

  const admin = createAdminClient();
  const { data: invite, error: inviteError } = await admin
    .from('invites')
    .select('*')
    .eq('code', code)
    .is('used_at', null)
    .maybeSingle();

  if (inviteError || !invite) {
    redirect('/login?error=' + encodeURIComponent('Invalid or already used invite code.'));
  }

  if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
    redirect('/login?error=' + encodeURIComponent('This invite link has expired.'));
  }

  const { data: authData, error: signUpError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (signUpError || !authData.user) {
    redirect('/login?error=' + encodeURIComponent(signUpError?.message || 'Sign up failed.'));
  }

  const { error: profileError } = await admin.from('profiles').insert({
    id: authData.user.id,
    email,
    username,
    display_name: displayName,
    role: 'member',
    status: 'pending',
  });

  if (profileError) {
    redirect('/login?error=' + encodeURIComponent(profileError.message));
  }

  await admin
    .from('invites')
    .update({ used_by: authData.user.id, used_at: new Date().toISOString() })
    .eq('id', invite.id);

  const supabase = await createClient();
  await supabase.auth.signInWithPassword({ email, password });

  revalidatePath('/', 'layout');
  redirect('/pending');
}

export async function generateInviteAction() {
  const { user } = await requireAdmin();
  const admin = createAdminClient();
  const code = "CLUB-" + Math.random().toString(36).slice(2, 8).toUpperCase();

  const { error } = await admin.from("invites").insert({
    code,
    created_by: user.id,
  });

  if (error) {
    redirect("/admin?error=" + encodeURIComponent(error.message));
  }
  revalidatePath("/admin");
}

export async function setMemberStatus(formData: FormData) {
  await requireAdmin();
  const memberId = String(formData.get('member_id') || '');
  const status = String(formData.get('status') || '') as 'approved' | 'rejected' | 'banned' | 'pending';

  if (!memberId || !['approved', 'rejected', 'banned', 'pending'].includes(status)) {
    return;
  }

  const admin = createAdminClient();

  if (status === 'approved') {
    const { count } = await admin
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('status', 'approved');

    if ((count ?? 0) >= 15) {
      redirect('/admin?error=' + encodeURIComponent('Member limit (15) reached.'));
    }
  }

  await admin
    .from('profiles')
    .update({
      status,
      approved_at: status === 'approved' ? new Date().toISOString() : null,
    })
    .eq('id', memberId);

  revalidatePath('/admin');
  revalidatePath('/');
}

export async function sendShout(formData: FormData) {
  const { user } = await requireApprovedMember();
  const message = String(formData.get('message') || '').trim();
  if (!message) return;

  const supabase = await createClient();
  await supabase.from('shouts').insert({
    author_id: user.id,
    message: message.slice(0, 280),
  });

  revalidatePath('/');
}

export async function createPost(formData: FormData) {
  const { user } = await requireApprovedMember();
  const content = String(formData.get('content') || '').trim();
  if (!content) return;

  const supabase = await createClient();
  await supabase.from('posts').insert({ author_id: user.id, content: content.slice(0, 1000) });
  revalidatePath('/');
}

export async function createPlan(formData: FormData) {
  const { user } = await requireApprovedMember();
  const title = String(formData.get('title') || '').trim();
  const details = String(formData.get('details') || '').trim();
  const eventDate = String(formData.get('event_date') || '').trim();
  if (!title) return;

  const supabase = await createClient();
  await supabase.from('plans').insert({ author_id: user.id, title, details, event_date: eventDate });
  revalidatePath('/plans');
}

export async function addMediaItem(formData: FormData) {
  const { user } = await requireApprovedMember();
  const title = String(formData.get('title') || '').trim();
  const category = String(formData.get('category') || 'music').trim();
  const note = String(formData.get('note') || '').trim();
  if (!title) return;

  const supabase = await createClient();
  await supabase.from('media_items').insert({ author_id: user.id, title, category, note });
  revalidatePath('/media');
}

export async function signGuestbook(formData: FormData) {
  const { user } = await requireApprovedMember();
  const message = String(formData.get('message') || '').trim();
  if (!message) return;

  const supabase = await createClient();
  await supabase.from('guestbook_entries').insert({ author_id: user.id, message: message.slice(0, 500) });
}

export async function addGalleryItem(formData: FormData) {
  const { user } = await requireApprovedMember();
  const supabase = await createClient();

  const file = formData.get('image_file') as File | null;
  let imageUrl = String(formData.get('image_url') || '').trim();
  const caption = String(formData.get('caption') || '').trim();

  if (file && file.size > 0) {
    if (file.size > 5 * 1024 * 1024) throw new Error('Max file size is 5MB');
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
    const path = `${user.id}/${Date.now()}-${crypto.randomUUID()}.${ext}`;

    const { error: uploadError } = await supabase.storage
      .from('gallery')
      .upload(path, file, {
        contentType: file.type || 'image/jpeg',
        upsert: false,
      });
    if (uploadError) throw new Error(uploadError.message);

    const { data: publicUrlData } = supabase.storage
      .from('gallery')
      .getPublicUrl(path);
    imageUrl = publicUrlData.publicUrl;
  }

  if (!imageUrl) return;

  await supabase.from('gallery_items').insert({
    author_id: user.id,
    image_url: imageUrl,
    caption,
  });
  revalidatePath('/gallery');
}

export async function updateProfile(formData: FormData) {
  const { user } = await requireApprovedMember();
  const displayName = String(formData.get('display_name') || '').trim();
  const bio = String(formData.get('bio') || '').trim();
  if (!displayName) return;

  const supabase = await createClient();
  await supabase.from('profiles').update({ display_name: displayName, bio }).eq('id', user.id);
  revalidatePath('/settings');
  revalidatePath('/members');
  revalidatePath('/');
}

export async function updateAvatar(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Not signed in');

  const file = formData.get('avatar') as File | null;
  if (!file || file.size === 0) throw new Error('No file selected');
  if (file.size > 2 * 1024 * 1024) throw new Error('Max file size is 2MB');

  const ext = file.name.split('.').pop()?.toLowerCase() || 'png';
  const filePath = `${user.id}/avatar.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from('avatars')
    .upload(filePath, file, { upsert: true, contentType: file.type });
  if (uploadError) throw uploadError;

  const { data: urlData } = supabase.storage
    .from('avatars')
    .getPublicUrl(filePath);

  const avatarUrl = `${urlData.publicUrl}?t=${Date.now()}`;

  const { error: updateError } = await supabase
    .from('profiles')
    .update({ avatar_url: avatarUrl })
    .eq('id', user.id);
  if (updateError) throw updateError;

  revalidatePath('/');
  revalidatePath('/settings');
  revalidatePath('/members');
}
