import test from 'node:test';
import assert from 'node:assert/strict';
import { orderActions, compareOrders, delayedOrder, orderMatches } from '../src/features/orders/order-actions.mjs';
import { toPaise, tableUrl } from '../src/lib/format.mjs';
import { parseOptions } from '../src/features/menu-management/menu-fields.mjs';

test('restricts order transitions by current status and staff role', () => {
  assert.deepEqual(orderActions({ status: 'placed' }, 'admin'), ['accepted', 'cancelled']);
  assert.deepEqual(orderActions({ status: 'preparing' }, 'kitchen'), ['ready', 'cancelled']);
  assert.deepEqual(orderActions({ status: 'ready' }, 'cashier'), []);
  assert.deepEqual(orderActions({ status: 'served' }, 'admin'), []);
  assert.deepEqual(orderActions({ status: 'ready', paymentStatus: 'paid' }, 'admin'), []);
});

test('prioritizes oldest active orders ahead of history', () => {
  const orders = [
    { status: 'served', createdAt: '2026-01-01T10:00:00Z' },
    { status: 'placed', createdAt: '2026-01-01T10:10:00Z' },
    { status: 'preparing', createdAt: '2026-01-01T10:05:00Z' },
  ];
  assert.deepEqual(orders.sort(compareOrders).map((order) => order.status), ['preparing', 'placed', 'served']);
});

test('flags delayed active orders without flagging historical tickets', () => {
  const createdAt = '2026-01-01T10:00:00Z';
  const now = Date.parse('2026-01-01T10:20:00Z');
  assert.equal(delayedOrder({ status: 'placed', createdAt }, now), true);
  assert.equal(delayedOrder({ status: 'served', createdAt }, now), false);
  assert.equal(orderMatches({ status: 'served', paymentStatus: 'paid' }, 'paid'), true);
});

test('parses decimal rupee input exactly without floating-point drift', () => {
  assert.equal(toPaise('1.01'), 101);
  assert.equal(toPaise('229.9'), 22990);
  assert.equal(toPaise('-20', { allowNegative: true }), -2000);
  for (const bad of ['1.001', '-1', '1e3', '', '2O']) assert.throws(() => toPaise(bad));
});

test('validates menu option syntax and duplicate names', () => {
  assert.deepEqual(parseOptions('Large | 30\n\nRegular | 0'), [{ name: 'Large', deltaPaise: 3000 }, { name: 'Regular', deltaPaise: 0 }]);
  assert.throws(() => parseOptions('Small | -20.5'), /supported range/);
  assert.throws(() => parseOptions('Large | 1\nlarge | 2'), /unique/);
  assert.throws(() => parseOptions('Large'), /one option/);
});

test('encodes table tokens into the customer URL without dropping existing parameters', () => {
  const link = new URL(tableUrl('foo# & bar', 'https://menu.example/test?lang=en'));
  assert.equal(link.searchParams.get('lang'), 'en');
  assert.equal(link.searchParams.get('table'), 'foo# & bar');
  assert.throws(() => tableUrl('abc', 'javascript:alert(1)'));
});

test('builds complete, non-overlapping groups for a two-way split', async () => {
  const { splitItemGroups } = await import('../src/features/billing/payment-helpers.mjs');
  assert.deepEqual(splitItemGroups(4, new Set([0, 2])), [[0, 2], [1, 3]]);
  assert.throws(() => splitItemGroups(2, new Set([0, 1])), /both|each side/);
});

test('builds unique payment operation keys and rejects zero value', async () => {
  const { operationKey, positiveAmount } = await import('../src/features/billing/payment-helpers.mjs');
  const key = operationKey();
  assert.match(key, /^[0-9a-f-]{36}$/);
  assert.notEqual(key, operationKey());
  assert.equal(positiveAmount('50.45'), 5045);
  assert.throws(() => positiveAmount('0'), /greater than zero/);
});

test('uses the authenticated API and accepts a bodyless sign-out response', async (t) => {
  const { staffApi } = await import('../src/lib/api.mjs');
  const mock = t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.match(url, /\/api\/staff\/logout$/);
    assert.equal(init.method, 'POST');
    assert.equal(init.headers.Authorization, 'Bearer example');
    return new Response(null, { status: 204 });
  });
  assert.equal(await staffApi('/logout', { token: 'example', method: 'POST' }), null);
  assert.equal(mock.mock.callCount(), 1);
});

test('recognizes order events spanning streamed chunks while ignoring heartbeat frames', async (t) => {
  const { watchOrders } = await import('../src/lib/api.mjs');
  t.mock.method(globalThis, 'fetch', async (_url, init) => {
    assert.equal(init.headers.Authorization, 'Bearer example');
    const chunks = [': connected\n\nevent: ord', 'er\ndata: {}\n', '\n: heartbeat\n\n'];
    const encoder = new TextEncoder();
    return new Response(new ReadableStream({ start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    } }));
  });
  let updates = 0;
  await watchOrders('example', () => updates++, new AbortController().signal);
  assert.equal(updates, 1);
});

test('finds orders by multiple terms across table, reference and dish', async () => {
  const { orderSearchMatches } = await import('../src/features/orders/order-actions.mjs');
  const order = { tableName: 'Patio 2', orderNumber: 'ORD-42', items: [{ name: 'Chilli Paneer' }] };
  assert.equal(orderSearchMatches(order, 'PANEER patio 42'), true);
  assert.equal(orderSearchMatches(order, 'patio rice'), false);
  assert.equal(orderSearchMatches({}, ''), true);
});

test('does not put corrupted timestamps ahead of real order timestamps', () => {
  const missing = { status: 'placed' };
  const valid = { status: 'placed', createdAt: '2026-12-22T10:00:00Z' };
  assert.deepEqual([missing, valid].sort(compareOrders), [valid, missing]);
  assert.equal(compareOrders(missing, missing), 0);
});

test('table directory combines normalized name search and active-state filter', async () => {
  const { matchesTable } = await import('../src/features/table-management/table-filter.mjs');
  assert.equal(matchesTable({ name: 'Patio 2', active: false }, ' patio ', 'disabled'), true);
  assert.equal(matchesTable({ name: 'Patio 2', active: false }, 'patio', 'active'), false);
  assert.equal(matchesTable({ name: 'Patio 2', active: true }, 'inside', ''), false);
});
