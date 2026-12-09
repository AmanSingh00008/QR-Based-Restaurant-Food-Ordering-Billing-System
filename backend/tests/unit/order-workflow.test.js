const assert = require('node:assert/strict');
const test = require('node:test');
const { assertTransition, validateCancellationReason } = require('../../src/services/order-workflow');

test('walks through the explicit kitchen transitions', () => {
  const states = ['placed', 'accepted', 'preparing', 'ready', 'served'];
  states.slice(1).forEach((state, i) => assert.doesNotThrow(() => assertTransition(states[i], state, 'pending')));
});

test('disallows skipped steps, paid mutations and restarting cancelled orders', () => {
  assert.throws(() => assertTransition('placed', 'ready', 'pending'), { status: 409 });
  assert.throws(() => assertTransition('ready', 'cancelled', 'paid'), { status: 409 });
  assert.throws(() => assertTransition('cancelled', 'placed', 'pending'), { status: 409 });
  assert.throws(() => assertTransition('ready', 'not-real', 'pending'), { status: 400 });
});

test('requires an explicit cancellation reason', () => {
  assert.doesNotThrow(() => assertTransition('preparing', 'cancelled', 'pending'));
  assert.equal(validateCancellationReason(' Out of ingredients ', 'cancelled'), 'Out of ingredients');
  assert.throws(() => validateCancellationReason(undefined, 'cancelled'), { status: 400 });
  assert.throws(() => validateCancellationReason('', 'cancelled'), { status: 400 });
});
