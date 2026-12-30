'use server';

import crypto from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { requireAdmin, requireApprovedMember } from '@/lib/auth-guard';
import {
  galleryUrlSchema,
  guestbookSchema,
  inviteSignupSchema,
  loginSchema,
  mediaItemSchema,
  memberStatusSchema,
  planSchema,
  postSchema,
  profileUpdateSchema,
  shoutSchema,
  uuidSchema,
} from '@/lib/validation';
import { resolveMusicMetadata } from '@/lib/music/resolve';

function firstError(issues: Array<{ message: string }>): string {
  return issues[0]?.message || 'Invalid input.';
}

export async function signInWithEmail(formData: FormData) {
  const parsed = loginSchema.safeParse({
    email: String(formData.get('email') || ''),
    password: String(formData.get('password') || ''),
  });

  if (!parsed.success) {
    redirect('/login?error=' + encodeURIComponent(firstError(parsed.error.issues)));
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);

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
  const rawDisplay = String(formData.get('display_name') || '').trim();
  const parsed = inviteSignupSchema.safeParse({
    code: String(formData.get('code') || ''),
    email: String(formData.get('email') || ''),
    password: String(formData.get('password') || ''),
    username: String(formData.get('username') || ''),
    display_name: rawDisplay || undefined,
  });

  if (!parsed.success) {
    const code = String(formData.get('code') || '').trim();
    const qs = code ? `&invite=${encodeURIComponent(code)}` : '';
    redirect('/login?error=' + encodeURIComponent(firstError(parsed.error.issues)) + qs);
  }

  const { code, email, password, username } = parsed.data;
  const displayName = parsed.data.display_name || username;
  const admin = createAdminClient();

  // Pre-check invite before creating an Auth user
  const { data: invite, error: inviteError } = await admin
    .from('invites')
    .select('id, expires_at, used_at')
    .eq('code', code)
    .maybeSingle();

  if (inviteError || !invite) {
    redirect('/login?error=' + encodeURIComponent('Invalid invite code.'));
  }

  if (invite.used_at) {
    redirect('/login?error=' + encodeURIComponent('This invite code has already been used.'));
  }

  if (invite.expires_at && new Date(invite.expires_at) < new Date()) {
    redirect('/login?error=' + encodeURIComponent('This invite link has expired.'));
  }

  // Ensure username isn't already taken
  const { data: existingUsername } = await admin
    .from('profiles')
    .select('id')
    .eq('username', username)
    .maybeSingle();

  if (existingUsername) {
    redirect(
      '/login?error=' +
        encodeURIComponent('That username is already taken.') +
        `&invite=${encodeURIComponent(code)}`
    );
  }

  const { data: authData, error: signUpError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });

  if (signUpError || !authData.user) {
    redirect('/login?error=' + encodeURIComponent(signUpError?.message || 'Sign up failed.'));
  }

  const userId = authData.user.id;

  // Atomically claim invite using FOR UPDATE lock (prevents concurrent reuse)
  const { error: claimError } = await admin.rpc('redeem_invite_atomic', {
    p_code: code,
    p_user_id: userId,
  });

  if (claimError) {
    // Fallback if migration 002 RPC hasn't been applied yet: conditional atomic update
    if (claimError.code === 'PGRST202') {
      const { data: claimed, error: fallbackErr } = await admin
        .from('invites')
        .update({ used_by: userId, used_at: new Date().toISOString() })
        .eq('id', invite.id)
        .is('used_at', null)
        .select('id')
        .maybeSingle();

      if (fallbackErr || !claimed) {
        await admin.auth.admin.deleteUser(userId);
        redirect('/login?error=' + encodeURIComponent('This invite code has already been used.'));
      }
    } else {
      await admin.auth.admin.deleteUser(userId);
      redirect('/login?error=' + encodeURIComponent(claimError.message));
    }
  }

  const { error: profileError } = await admin.from('profiles').insert({
    id: userId,
    email,
    username,
    display_name: displayName,
    role: 'member',
    status: 'pending',
  });

  if (profileError) {
    // Roll back invite claim & orphaned auth user
    await admin.from('invites').update({ used_by: null, used_at: null }).eq('id', invite.id);
    await admin.auth.admin.deleteUser(userId);
    redirect('/login?error=' + encodeURIComponent(profileError.message));
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    redirect('/login?error=' + encodeURIComponent('Account created! Please sign in.'));
  }

  revalidatePath('/', 'layout');
  redirect('/pending');
}

export async function generateInviteAction() {
  const { user } = await requireAdmin();
  const admin = createAdminClient();
  const code = 'CLUB-' + crypto.randomBytes(6).toString('hex').toUpperCase();

  const { error } = await admin.from('invites').insert({
    code,
    created_by: user.id,
  });

  if (error) {
    redirect('/admin?error=' + encodeURIComponent(error.message));
  }
  revalidatePath('/admin');
}

export async function revokeInviteAction(formData: FormData) {
  await requireAdmin();
  const inviteId = uuidSchema.safeParse(String(formData.get('invite_id') || ''));
  if (!inviteId.success) {
    redirect('/admin?error=' + encodeURIComponent('Invalid invite ID.'));
  }

  const admin = createAdminClient();
  const { error } = await admin
    .from('invites')
    .delete()
    .eq('id', inviteId.data)
    .is('used_at', null);

  if (error) {
    redirect('/admin?error=' + encodeURIComponent(error.message));
  }
  revalidatePath('/admin');
}

export async function setMemberStatus(formData: FormData) {
  const { user } = await requireAdmin();
  const memberIdParsed = uuidSchema.safeParse(String(formData.get('member_id') || ''));
  const statusParsed = memberStatusSchema.safeParse(String(formData.get('status') || ''));

  if (!memberIdParsed.success || !statusParsed.success) {
    redirect('/admin?error=' + encodeURIComponent('Invalid member update request.'));
  }

  const memberId = memberIdParsed.data;
  const status = statusParsed.data;

  if (memberId === user.id && status !== 'approved') {
    redirect('/admin?error=' + encodeURIComponent('You cannot remove or ban your own admin account.'));
  }

  const admin = createAdminClient();

  if (status === 'approved') {
    const { count, error: countError } = await admin
      .from('profiles')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'approved')
      .neq('id', memberId);

    if (countError) {
      redirect('/admin?error=' + encodeURIComponent(countError.message));
    }

    if ((count ?? 0) >= 15) {
      redirect('/admin?error=' + encodeURIComponent('Member limit (15) reached.'));
    }
  }

  const { error } = await admin
    .from('profiles')
    .update({
      status,
      approved_at: status === 'approved' ? new Date().toISOString() : null,
    })
    .eq('id', memberId);

  if (error) {
    redirect('/admin?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/admin');
  revalidatePath('/members');
  revalidatePath('/');
}

export async function sendShout(formData: FormData) {
  const { user } = await requireApprovedMember();
  const parsed = shoutSchema.safeParse({
    message: String(formData.get('message') || ''),
  });
  if (!parsed.success) return;

  const supabase = await createClient();
  const { error } = await supabase.from('shouts').insert({
    author_id: user.id,
    message: parsed.data.message,
  });

  if (error) {
    redirect('/?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/');
}

export async function deleteShout(formData: FormData) {
  const { user, profile } = await requireApprovedMember();
  const idParsed = uuidSchema.safeParse(String(formData.get('id') || ''));
  if (!idParsed.success) return;

  const supabase = await createClient();
  const query = supabase.from('shouts').delete().eq('id', idParsed.data);
  if (profile.role !== 'admin') query.eq('author_id', user.id);
  const { error } = await query;

  if (error) {
    redirect('/?error=' + encodeURIComponent(error.message));
  }
  revalidatePath('/');
}

export async function createPost(formData: FormData) {
  const { user } = await requireApprovedMember();
  const parsed = postSchema.safeParse({
    content: String(formData.get('content') || ''),
  });
  if (!parsed.success) {
    redirect('/?error=' + encodeURIComponent(firstError(parsed.error.issues)));
  }

  const supabase = await createClient();
  const { error } = await supabase.from('posts').insert({
    author_id: user.id,
    content: parsed.data.content,
  });

  if (error) {
    redirect('/?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/');
}

export async function deletePost(formData: FormData) {
  const { user, profile } = await requireApprovedMember();
  const idParsed = uuidSchema.safeParse(String(formData.get('id') || ''));
  if (!idParsed.success) return;

  const supabase = await createClient();
  const query = supabase.from('posts').delete().eq('id', idParsed.data);
  if (profile.role !== 'admin') query.eq('author_id', user.id);
  const { error } = await query;

  if (error) {
    redirect('/?error=' + encodeURIComponent(error.message));
  }
  revalidatePath('/');
}

export async function createPlan(formData: FormData) {
  const { user } = await requireApprovedMember();
  const parsed = planSchema.safeParse({
    title: String(formData.get('title') || ''),
    event_date: String(formData.get('event_date') || ''),
    details: String(formData.get('details') || ''),
  });
  if (!parsed.success) {
    redirect('/plans?error=' + encodeURIComponent(firstError(parsed.error.issues)));
  }

  const supabase = await createClient();
  const { error } = await supabase.from('plans').insert({
    author_id: user.id,
    title: parsed.data.title,
    details: parsed.data.details,
    event_date: parsed.data.event_date,
  });

  if (error) {
    redirect('/plans?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/plans');
}

export async function deletePlan(formData: FormData) {
  const { user, profile } = await requireApprovedMember();
  const idParsed = uuidSchema.safeParse(String(formData.get('id') || ''));
  if (!idParsed.success) return;

  const supabase = await createClient();
  const query = supabase.from('plans').delete().eq('id', idParsed.data);
  if (profile.role !== 'admin') query.eq('author_id', user.id);
  await query;
  revalidatePath('/plans');
}

export async function addMediaItem(formData: FormData) {
  const { user } = await requireApprovedMember();
  const parsed = mediaItemSchema.safeParse({
    title: String(formData.get('title') || ''),
    category: String(formData.get('category') || 'music'),
    note: String(formData.get('note') || ''),
    music_url: String(formData.get('music_url') || ''),
  });
  if (!parsed.success) {
    redirect('/media?error=' + encodeURIComponent(firstError(parsed.error.issues)));
  }

  let musicMeta = null;
  let musicUrl: string | null = null;

  if (parsed.data.music_url) {
    musicMeta = await resolveMusicMetadata(parsed.data.music_url);
    if (!musicMeta) {
      redirect(
        '/media?error=' +
          encodeURIComponent('Supported music links: Spotify, YouTube Music, Apple Music, or SoundCloud.')
      );
    }
    musicUrl = musicMeta.originalUrl;
  }

  const supabase = await createClient();
  const { error } = await supabase.from('media_items').insert({
    author_id: user.id,
    title: parsed.data.title,
    category: parsed.data.category,
    note: parsed.data.note,
    music_url: musicUrl,
    music_meta: musicMeta,
  });

  if (error) {
    redirect('/media?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/media');
}

export async function deleteMediaItem(formData: FormData) {
  const { user, profile } = await requireApprovedMember();
  const idParsed = uuidSchema.safeParse(String(formData.get('id') || ''));
  if (!idParsed.success) return;

  const supabase = await createClient();
  const query = supabase.from('media_items').delete().eq('id', idParsed.data);
  if (profile.role !== 'admin') query.eq('author_id', user.id);
  await query;
  revalidatePath('/media');
}

export async function signGuestbook(formData: FormData) {
  const { user } = await requireApprovedMember();
  const parsed = guestbookSchema.safeParse({
    message: String(formData.get('message') || ''),
  });
  if (!parsed.success) {
    redirect('/guestbook?error=' + encodeURIComponent(firstError(parsed.error.issues)));
  }

  const supabase = await createClient();
  const { error } = await supabase.from('guestbook_entries').insert({
    author_id: user.id,
    message: parsed.data.message,
  });

  if (error) {
    redirect('/guestbook?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/guestbook');
}

export async function addGalleryItem(formData: FormData) {
  const { user } = await requireApprovedMember();
  const parsed = galleryUrlSchema.safeParse({
    image_url: String(formData.get('image_url') || ''),
    caption: String(formData.get('caption') || ''),
  });
  if (!parsed.success) {
    redirect('/gallery?error=' + encodeURIComponent(firstError(parsed.error.issues)));
  }

  const supabase = await createClient();
  const { error } = await supabase.from('gallery_items').insert({
    author_id: user.id,
    image_url: parsed.data.image_url,
    caption: parsed.data.caption,
  });

  if (error) {
    redirect('/gallery?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/gallery');
}

export async function addUploadedGalleryItemAction(payload: {
  storage_path: string;
  caption?: string;
  mime_type: string;
  size_bytes: number;
  width?: number | null;
  height?: number | null;
}): Promise<{ ok: boolean; error?: string }> {
  const { user } = await requireApprovedMember();

  if (!payload.storage_path.startsWith(`${user.id}/`)) {
    return { ok: false, error: 'Invalid upload path.' };
  }

  const supabase = await createClient();
  const { error } = await supabase.from('gallery_items').insert({
    author_id: user.id,
    image_url: null,
    storage_path: payload.storage_path,
    caption: (payload.caption || '').trim().slice(0, 240),
    mime_type: payload.mime_type,
    size_bytes: payload.size_bytes,
    width: payload.width ?? null,
    height: payload.height ?? null,
  });

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/gallery');
  return { ok: true };
}

export async function deleteGalleryItem(formData: FormData) {
  const { user, profile } = await requireApprovedMember();
  const idParsed = uuidSchema.safeParse(String(formData.get('id') || ''));
  if (!idParsed.success) return;

  const supabase = await createClient();
  const { data: item } = await supabase
    .from('gallery_items')
    .select('id, author_id, storage_path')
    .eq('id', idParsed.data)
    .maybeSingle();

  if (!item) return;
  if (item.author_id !== user.id && profile.role !== 'admin') return;

  if (item.storage_path) {
    await supabase.storage.from('gallery-media').remove([item.storage_path]);
  }

  await supabase.from('gallery_items').delete().eq('id', item.id);
  revalidatePath('/gallery');
}

export async function updateProfile(formData: FormData) {
  const { user } = await requireApprovedMember();
  const parsed = profileUpdateSchema.safeParse({
    display_name: String(formData.get('display_name') || ''),
    bio: String(formData.get('bio') || ''),
  });
  if (!parsed.success) {
    redirect('/settings?error=' + encodeURIComponent(firstError(parsed.error.issues)));
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({
      display_name: parsed.data.display_name,
      bio: parsed.data.bio,
    })
    .eq('id', user.id);

  if (error) {
    redirect('/settings?error=' + encodeURIComponent(error.message));
  }

  revalidatePath('/settings');
  revalidatePath('/members');
  revalidatePath('/');
  redirect('/settings?saved=1');
}

export async function updateAvatarPathAction(
  avatarPath: string
): Promise<{ ok: boolean; error?: string }> {
  const { user } = await requireApprovedMember();
  if (!avatarPath.startsWith(`${user.id}/`) || avatarPath.includes('..')) {
    return { ok: false, error: 'Invalid avatar path.' };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from('profiles')
    .update({ avatar_path: avatarPath })
    .eq('id', user.id);

  if (error) {
    return { ok: false, error: error.message };
  }

  revalidatePath('/settings');
  revalidatePath('/members');
  revalidatePath('/');
  return { ok: true };
}
