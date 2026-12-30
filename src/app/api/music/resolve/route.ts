import { NextResponse } from 'next/server';
import { requireApprovedApiUser } from '@/lib/auth-guard';
import { resolveMusicMetadata } from '@/lib/music/resolve';

export async function GET(request: Request) {
  const auth = await requireApprovedApiUser();
  if (!auth.ok) return auth.response;

  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url') || '';
  if (!rawUrl || rawUrl.length > 2048) {
    return NextResponse.json({ error: 'Missing or invalid url parameter' }, { status: 400 });
  }

  const metadata = await resolveMusicMetadata(rawUrl);
  if (!metadata) {
    return NextResponse.json(
      { error: 'Unsupported link. Use Spotify, YouTube Music, Apple Music, or SoundCloud.' },
      { status: 422 }
    );
  }

  return NextResponse.json({ metadata });
}
