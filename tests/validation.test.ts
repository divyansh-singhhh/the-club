import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  galleryUrlSchema,
  inviteSignupSchema,
  isSafeHttpsUrl,
  sendMessageSchema,
  uploadUrlRequestSchema,
} from '../src/lib/validation.ts';

describe('zod validation schemas', () => {
  it('allows https URLs and rejects javascript/http/data schemes', () => {
    assert.equal(isSafeHttpsUrl('https://example.com/photo.jpg'), true);
    assert.equal(isSafeHttpsUrl('http://example.com/photo.jpg'), false);
    assert.equal(isSafeHttpsUrl('javascript:alert(1)'), false);
    assert.equal(isSafeHttpsUrl('data:image/svg+xml;base64,abc'), false);
    assert.equal(galleryUrlSchema.safeParse({ image_url: 'javascript:alert(1)' }).success, false);
  });

  it('enforces invite signup username & password rules', () => {
    const valid = inviteSignupSchema.safeParse({
      code: 'CLUB-ABCDEF123456',
      email: 'Test@Example.com',
      password: 'strong-password-1',
      username: 'ayush_07',
    });
    assert.equal(valid.success, true);

    assert.equal(
      inviteSignupSchema.safeParse({
        code: 'CLUB-ABCDEF',
        email: 'a@b.com',
        password: 'short',
        username: 'ayush_07',
      }).success,
      false
    );

    assert.equal(
      inviteSignupSchema.safeParse({
        code: 'CLUB-ABCDEF',
        email: 'a@b.com',
        password: 'validpassword',
        username: 'bad username!',
      }).success,
      false
    );
  });

  it('validates message and upload payloads', () => {
    assert.equal(sendMessageSchema.safeParse({ body: 'hey!' }).success, true);
    assert.equal(sendMessageSchema.safeParse({ body: 'a'.repeat(4001) }).success, false);
    assert.equal(
      uploadUrlRequestSchema.safeParse({
        bucket: 'chat-media',
        conversation_id: '11111111-1111-1111-1111-111111111111',
        mime_type: 'image/webp',
        size_bytes: 5000,
        file_name: 'pic.webp',
      }).success,
      true
    );
  });
});
