import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  extractFirstUrl,
  isAllowedArtworkUrl,
  isAllowedMusicEmbedUrl,
  parseMusicUrl,
} from '../src/lib/music/parser.ts';

describe('music URL parser', () => {
  it('parses Spotify track links into official embed + oEmbed', () => {
    const res = parseMusicUrl('https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC?si=abc');
    assert.ok(res);
    assert.equal(res.platform, 'spotify');
    assert.equal(res.entityType, 'track');
    assert.equal(res.embedUrl, 'https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC?utm_source=generator');
    assert.ok(res.oembedEndpoint?.startsWith('https://open.spotify.com/oembed?url='));
  });

  it('parses localized Spotify links', () => {
    const res = parseMusicUrl('https://open.spotify.com/intl-en/album/1ATL5GLyefJaxhQzSPVrLX');
    assert.ok(res);
    assert.equal(res.platform, 'spotify');
    assert.equal(res.entityType, 'album');
  });

  it('parses YouTube Music & youtu.be links into youtube-nocookie embed', () => {
    const ytm = parseMusicUrl('https://music.youtube.com/watch?v=dQw4w9WgXcQ&feature=share');
    assert.ok(ytm);
    assert.equal(ytm.platform, 'youtube_music');
    assert.equal(ytm.platformLabel, 'YouTube Music');
    assert.equal(ytm.embedUrl, 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ');

    const short = parseMusicUrl('https://youtu.be/dQw4w9WgXcQ');
    assert.ok(short);
    assert.equal(short.entityId, 'dQw4w9WgXcQ');
  });

  it('parses Apple Music album & song links', () => {
    const album = parseMusicUrl('https://music.apple.com/us/album/blonde/1146195596');
    assert.ok(album);
    assert.equal(album.platform, 'apple_music');
    assert.equal(album.entityType, 'album');
    assert.equal(album.embedUrl, 'https://embed.music.apple.com/us/album/blonde/1146195596');
    assert.equal(album.oembedEndpoint, null);

    const song = parseMusicUrl('https://music.apple.com/us/album/blonde/1146195596?i=1146195719');
    assert.ok(song);
    assert.equal(song.entityType, 'track');
    assert.equal(song.entityId, '1146195719');
  });

  it('parses SoundCloud track links and handles short links gracefully', () => {
    const track = parseMusicUrl('https://soundcloud.com/forss/flickermood');
    assert.ok(track);
    assert.equal(track.platform, 'soundcloud');
    assert.ok(track.embedUrl?.startsWith('https://w.soundcloud.com/player/'));

    const short = parseMusicUrl('https://on.soundcloud.com/abc123');
    assert.ok(short);
    assert.equal(short.embedUrl, null);
  });

  it('rejects unsupported, malicious, and credentialed URLs', () => {
    assert.equal(parseMusicUrl('javascript:alert(1)'), null);
    assert.equal(parseMusicUrl('https://evil.example.com/track/123'), null);
    assert.equal(parseMusicUrl('https://user:pass@open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'), null);
    assert.equal(parseMusicUrl('http://127.0.0.1:8080/track/abc'), null);
    assert.equal(parseMusicUrl('not a url'), null);
  });

  it('validates embed and artwork URL allowlists', () => {
    assert.equal(isAllowedMusicEmbedUrl('https://open.spotify.com/embed/track/abc'), true);
    assert.equal(isAllowedMusicEmbedUrl('https://evil.com/embed/track/abc'), false);
    assert.equal(isAllowedMusicEmbedUrl('http://open.spotify.com/embed/track/abc'), false);
    assert.equal(isAllowedArtworkUrl('https://i.scdn.co/image/abc'), true);
    assert.equal(isAllowedArtworkUrl('javascript:alert(1)'), false);
  });

  it('extracts first URL without trailing punctuation', () => {
    assert.equal(
      extractFirstUrl('listen to this https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC!'),
      'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC'
    );
  });
});
