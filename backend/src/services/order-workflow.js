const { problem } = require('../utils/pricing');

const ORDER_STATUSES = ['placed', 'accepted', 'preparing', 'ready', 'served', 'cancelled'];
const TRANSITIONS = Object.freeze({
  placed: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['served', 'cancelled'],
  served: [],
  cancelled: [],
});
const PAYMENT_METHODS = ['cash', 'terminal'];

function assertTransition(from, to, paymentStatus) {
  if (typeof to !== 'string' || !ORDER_STATUSES.includes(to)) {
    throw problem(400, 'Choose a valid order status.');
  }
  if (paymentStatus === 'paid' || !TRANSITIONS[from]?.includes(to)) {
    throw problem(409, `Cannot change an order from ${from} to ${to}.`);
  }
}

function validateCancellationReason(reason, status) {
  if (status !== 'cancelled') return null;
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 200) {
    throw problem(400, 'Provide a cancellation reason up to 200 characters.');
  }
  return reason.trim();
}

module.exports = { ORDER_STATUSES, PAYMENT_METHODS, assertTransition, validateCancellationReason };
