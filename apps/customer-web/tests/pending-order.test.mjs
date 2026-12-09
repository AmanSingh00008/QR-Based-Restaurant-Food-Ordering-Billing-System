import test from 'node:test';
import assert from 'node:assert/strict';
import { readPendingOrder, savePendingOrder, readLastOrder, saveLastOrder } from '../src/features/cart/pending-order.mjs';

function memoryStorage() {
  const store = new Map();
  return { getItem: (key) => store.get(key), setItem: (key, value) => store.set(key, value), removeItem: (key) => store.delete(key) };
}

test('persists one recoverable attempt per table and clears it on confirmation', () => {
  const storage = memoryStorage();
  const attempt = { key: 'same-key', payload: 'same-payload', cart: [{ itemId: 'item', quantity: 1 }] };
  savePendingOrder(storage, 'table-a', attempt);
  assert.deepEqual(readPendingOrder(storage, 'table-a'), attempt);
  assert.equal(readPendingOrder(storage, 'table-b'), null);
  savePendingOrder(storage, 'table-a', null);
  assert.equal(readPendingOrder(storage, 'table-a'), null);
});

test('keeps the last order per table without returning another table’s order', () => {
  const storage = memoryStorage();
  saveLastOrder(storage, 'table-a', 'order-1');
  assert.equal(readLastOrder(storage, 'table-a'), 'order-1');
  assert.equal(readLastOrder(storage, 'table-b'), undefined);
});

test('storage restrictions do not break checkout', () => {
  const storage = { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } };
  assert.equal(readPendingOrder(storage, 'table'), null);
  assert.doesNotThrow(() => savePendingOrder(storage, 'table', { key: 'x' }));
});
