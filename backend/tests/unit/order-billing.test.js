const assert = require('node:assert/strict');
const test = require('node:test');
const { equalSplit, itemSplit, planPayment, planRefund } = require('../../src/services/order-billing');

const pending = { status: 'served', paymentStatus: 'pending', totalPaise: 1001, paidPaise: 0 };

test('accepts partial payment only with an idempotency key and defaults to the outstanding amount', () => {
  assert.throws(() => planPayment(pending, { method: 'cash', amountPaise: 1 }), { status: 400 });
  assert.throws(() => planPayment(pending, { method: 'online' }), { status: 400 });
  assert.throws(() => planPayment({ ...pending, status: 'placed' }, { method: 'cash' }), { status: 409 });
  const first = planPayment(pending, { method: 'cash', amountPaise: 100, key: 'payment-key-1' });
  assert.equal(first.nextStatus, 'partially_paid');
  const partial = { ...pending, paymentStatus: 'partially_paid', paidPaise: 100 };
  const rest = planPayment(partial, { method: 'terminal' });
  assert.equal(rest.nextStatus, 'paid');
  assert.equal(rest.entry.amountPaise, 901);
  assert.throws(() => planPayment(partial, { method: 'cash', amountPaise: 902, key: 'payment-key-2' }), { status: 409 });
});

test('replays matching payments without permitting changed amounts or methods', () => {
  const input = { method: 'cash', amountPaise: 100, key: 'payment-key-1' };
  const entry = planPayment(pending, input).entry;
  const partial = { ...pending, payments: [entry], paymentStatus: 'partially_paid', paidPaise: 100 };
  assert.equal(planPayment(partial, input).replay, true);
  assert.throws(() => planPayment(partial, { ...input, amountPaise: 101 }), { status: 409 });
  const paid = { ...pending, paymentStatus: 'paid', paidPaise: 1001, paymentMethod: 'cash' };
  assert.equal(planPayment(paid, { method: 'cash' }).replay, true);
  assert.throws(() => planPayment(paid, { method: 'terminal' }), { status: 409 });
});

test('records and replays bounded refunds with explicit reason', () => {
  const paid = { ...pending, paymentStatus: 'paid', paidPaise: 1001 };
  assert.throws(() => planRefund(paid, { amountPaise: 100, reason: '', key: 'refund-key-1' }), { status: 400 });
  assert.throws(() => planRefund(pending, { amountPaise: 100, reason: 'Return', key: 'refund-key-1' }), { status: 409 });
  const refund = planRefund(paid, { amountPaise: 500, reason: ' Returned ', key: 'refund-key-1' });
  assert.equal(refund.nextStatus, 'partially_refunded');
  const state = { ...paid, refundedPaise: 500, refunds: [refund.entry], paymentStatus: refund.nextStatus };
  assert.equal(planRefund(state, { amountPaise: 500, reason: 'Returned', key: 'refund-key-1' }).replay, true);
  assert.throws(() => planRefund(state, { amountPaise: 502, reason: 'Return', key: 'refund-key-2' }), { status: 409 });
  assert.equal(planRefund(state, { amountPaise: 501, reason: 'Return', key: 'refund-key-2' }).nextStatus, 'refunded');
});

test('equal splits distribute the remaining paise with no rounding loss', () => {
  assert.deepEqual(equalSplit(pending, '3').shares.map(({ totalPaise }) => totalPaise), [334, 334, 333]);
  assert.throws(() => equalSplit(pending, '1'), { status: 400 });
});

test('item splits allocate adjustments proportionally and reject duplicate or missing lines', () => {
  const order = {
    totalPaise: 1101,
    subtotalPaise: 1001,
    items: [{ lineTotalPaise: 500 }, { lineTotalPaise: 300 }, { lineTotalPaise: 201 }],
  };
  assert.deepEqual(itemSplit(order, [[0], [1, 2]]).shares.map(({ totalPaise }) => totalPaise), [550, 551]);
  assert.throws(() => itemSplit(order, [[0], [0, 2]]), { status: 400 });
  assert.throws(() => itemSplit(order, [[0], [2]]), { status: 400 });
});
