import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  aggregateReactions,
  computeFirstUnreadMessageId,
  formatDurationMs,
  formatTypingLabel,
  mergeMessages,
  shouldGroupWithPrevious,
} from '../src/lib/chat/helpers.ts';
import type { MessageRecord } from '../src/lib/chat/types.ts';

function makeMsg(overrides: Partial<MessageRecord> = {}): MessageRecord {
  return {
    id: overrides.id ?? 'm1',
    conversation_id: 'c1',
    sender_id: 'u1',
    body: 'hello',
    kind: 'text',
    reply_to_id: null,
    music_meta: null,
    client_nonce: null,
    edited_at: null,
    deleted_at: null,
    created_at: '2026-12-30T10:00:00.000Z',
    ...overrides,
  };
}

describe('chat helpers', () => {
  it('reconciles optimistic message with authoritative server message via client_nonce', () => {
    const optimistic = makeMsg({
      id: 'temp-123',
      client_nonce: 'nonce-abcdefgh',
      deliveryStatus: 'sending',
    });
    const confirmed = makeMsg({
      id: 'real-uuid-1',
      client_nonce: 'nonce-abcdefgh',
      deliveryStatus: 'sent',
      created_at: '2026-12-30T10:00:01.000Z',
    });

    const merged = mergeMessages([optimistic], [confirmed]);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].id, 'real-uuid-1');
    assert.equal(merged[0].deliveryStatus, 'sent');
  });

  it('deduplicates identical IDs and sorts chronologically', () => {
    const m2 = makeMsg({ id: 'm2', created_at: '2026-12-30T10:05:00.000Z' });
    const m1 = makeMsg({ id: 'm1', created_at: '2026-12-30T10:01:00.000Z' });
    const merged = mergeMessages([m2], [m1, m2]);
    assert.deepEqual(
      merged.map((m) => m.id),
      ['m1', 'm2']
    );
  });

  it('groups consecutive messages within 5 minutes unless reply or different sender', () => {
    const m1 = makeMsg({ id: 'm1', sender_id: 'u1', created_at: '2026-12-30T10:00:00.000Z' });
    const m2 = makeMsg({ id: 'm2', sender_id: 'u1', created_at: '2026-12-30T10:02:00.000Z' });
    const m3 = makeMsg({ id: 'm3', sender_id: 'u1', reply_to_id: 'm1', created_at: '2026-12-30T10:03:00.000Z' });
    const m4 = makeMsg({ id: 'm4', sender_id: 'u2', created_at: '2026-12-30T10:03:30.000Z' });
    assert.equal(shouldGroupWithPrevious(m1, m2), true);
    assert.equal(shouldGroupWithPrevious(m2, m3), false);
    assert.equal(shouldGroupWithPrevious(m3, m4), false);
  });

  it('finds first unread message from another user after last_read_at', () => {
    const msgs = [
      makeMsg({ id: 'm1', sender_id: 'u2', created_at: '2026-12-30T10:00:00.000Z' }),
      makeMsg({ id: 'm2', sender_id: 'u1', created_at: '2026-12-30T10:02:00.000Z' }),
      makeMsg({ id: 'm3', sender_id: 'u2', created_at: '2026-12-30T10:03:00.000Z' }),
    ];
    assert.equal(computeFirstUnreadMessageId(msgs, 'u1', '2026-12-30T10:01:00.000Z'), 'm3');
    assert.equal(computeFirstUnreadMessageId(msgs, 'u1', '2026-12-30T10:05:00.000Z'), null);
  });

  it('aggregates reactions and marks mine', () => {
    const res = aggregateReactions(
      [
        { message_id: 'm1', user_id: 'u1', emoji: '❤️', created_at: '' },
        { message_id: 'm1', user_id: 'u2', emoji: '❤️', created_at: '' },
        { message_id: 'm1', user_id: 'u2', emoji: '🔥', created_at: '' },
      ],
      'u1'
    );
    assert.equal(res[0].emoji, '❤️');
    assert.equal(res[0].count, 2);
    assert.equal(res[0].reactedByMe, true);
    assert.equal(res[1].reactedByMe, false);
  });

  it('formats durations and typing labels cleanly', () => {
    assert.equal(formatDurationMs(65_000), '1:05');
    assert.equal(formatTypingLabel([]), '');
    assert.equal(formatTypingLabel(['Ayush']), 'Ayush is typing...');
    assert.equal(formatTypingLabel(['Ayush', 'Divyansh']), 'Ayush and Divyansh are typing...');
    assert.equal(formatTypingLabel(['Ayush', 'Divyansh', 'Riya']), 'Ayush and 2 others are typing...');
  });
});
