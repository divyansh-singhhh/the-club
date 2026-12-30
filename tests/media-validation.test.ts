import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStoragePath,
  sanitizeFileName,
  validateMediaForBucket,
} from '../src/lib/media/validate.ts';

describe('media validation', () => {
  it('accepts valid images and rejects invalid MIME or oversized files', () => {
    assert.equal(validateMediaForBucket('chat-media', 'image/png', 1024).ok, true);
    assert.equal(validateMediaForBucket('chat-media', 'image/svg+xml', 1024).ok, false);
    assert.equal(validateMediaForBucket('chat-media', 'text/html', 1024).ok, false);
    assert.equal(validateMediaForBucket('chat-media', 'image/jpeg', 20 * 1024 * 1024).ok, false);
    assert.equal(validateMediaForBucket('chat-media', 'image/jpeg', 0).ok, false);
  });

  it('validates audio and avatar buckets independently', () => {
    assert.equal(validateMediaForBucket('chat-audio', 'audio/mpeg', 2 * 1024 * 1024).ok, true);
    assert.equal(validateMediaForBucket('chat-audio', 'image/png', 1024).ok, false);
    assert.equal(validateMediaForBucket('avatars', 'image/webp', 500_000).ok, true);
    assert.equal(validateMediaForBucket('avatars', 'image/gif', 500_000).ok, false);
    assert.equal(validateMediaForBucket('avatars', 'image/png', 8 * 1024 * 1024).ok, false);
  });

  it('sanitizes filenames and generates safe unique storage paths', () => {
    assert.equal(sanitizeFileName('../../evil<script>.png'), '....evil_script_.png');
    const path = buildStoragePath(['conv-1', 'user-2'], 'png');
    assert.match(path, /^conv-1\/user-2\/[a-zA-Z0-9-]+\.png$/);
  });
});
