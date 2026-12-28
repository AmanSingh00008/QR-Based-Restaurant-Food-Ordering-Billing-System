import test from 'node:test';
import assert from 'node:assert/strict';
import { orderAgeMinutes, delayedOrder, compareOrders } from '../src/features/orders/order-actions.mjs';
const now = Date.parse('2026-12-28T11:00:00Z');
test('does not report impossible, zone-less or future creation timestamps as real ages', () => {
  for (const createdAt of ['2026-02-30T00:00:00Z','2026-12-28T10:00:00','2026-12-28T11:01:00Z','2026-12-27T24:00:00Z',null]) {
    assert.equal(orderAgeMinutes({createdAt}, now), null);
    assert.equal(delayedOrder({status:'placed',createdAt}, now), false);
  }
});
test('uses the same age calculation for ticket delay and chronological UTC time', () => {
  const old = {status:'placed', createdAt:'2026-12-28T16:10:00+05:30'};
  assert.equal(orderAgeMinutes(old, now),20);
  assert.equal(delayedOrder(old, now),true);
  assert.equal(delayedOrder({...old,status:'served'},now),false);
  const malformed={status:'placed',createdAt:'2026-02-30T00:00:00Z'};
  assert.equal(compareOrders(old, malformed),-1);
});
