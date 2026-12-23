import test from 'node:test';
import assert from 'node:assert/strict';
import { compareRequests } from '../src/features/assistance/queue.mjs';

test('prioritizes oldest valid request and keeps invalid timestamps last', () => {
  const rows = [{ id: 3, createdAt: 'invalid' }, { id: 2, createdAt: '2026-01-01T10:00:00Z' }, { id: 1, createdAt: '2026-01-01T09:00:00Z' }];
  assert.deepEqual(rows.sort(compareRequests).map(row => row.id), [1, 2, 3]);
});

test('invalid request timestamps are not rendered as Invalid Date', async () => {
 const {validRequestTime} = await import('../src/features/assistance/queue.mjs');
 assert.equal(validRequestTime('bad'),null);
 assert.equal(validRequestTime(null),null);
 assert.equal(validRequestTime('2026-12-23T00:00:00Z').toISOString(),'2026-12-23T00:00:00.000Z');
});
