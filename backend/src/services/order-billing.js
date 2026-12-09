const { problem } = require('../utils/pricing');

const scopes = {
  PAYMENT: 'payment',
  REFUND: 'refund',
};

function getBalance(order) {
  return order.totalPaise - (order.paidPaise ?? 0);
}

function moneyAmount(value, label) {
  if (!Number.isSafeInteger(value) || value < 1) {
    throw problem(400, `${label} must be a positive integer in paise.`);
  }
  return value;
}

function operationKey(key, required, scope) {
  if (key === undefined && !required) return null;
  if (typeof key !== 'string' || !/^[A-Za-z0-9._~-]{8,128}$/.test(key)) {
    throw problem(400, `A valid Idempotency-Key header is required for this ${scope}.`);
  }
  return key;
}

function planPayment(order, { method, amountPaise, key }) {
  if (!['cash', 'terminal'].includes(method)) throw problem(400, 'Payment method must be cash or terminal.');
  const explicit = amountPaise !== undefined;
  if (explicit) moneyAmount(amountPaise, 'Payment amount');
  const idempotencyKey = operationKey(key, explicit, scopes.PAYMENT);
  if (idempotencyKey) {
    const previous = order.payments?.find((payment) => payment.key === idempotencyKey);
    if (previous) {
      if (previous.method !== method || previous.requestedAmountPaise !== (explicit ? amountPaise : null)) {
        throw problem(409, 'This payment key was already used for a different payment.');
      }
      return { replay: true };
    }
  }
  if (order.status !== 'served') throw problem(409, 'Only served orders can be marked as paid.');
  const pending = getBalance(order);
  if (pending === 0 && order.paymentStatus === 'paid') {
    if (!explicit && !idempotencyKey && order.paymentMethod === method) return { replay: true };
    throw problem(409, 'This order is already paid.');
  }
  if (['refunded', 'partially_refunded'].includes(order.paymentStatus)) {
    throw problem(409, 'Payments cannot be added after a refund has been recorded.');
  }
  const amount = explicit ? amountPaise : pending;
  if (amount > pending) throw problem(409, 'Payment amount exceeds the outstanding balance.');
  const fullyPaid = amount === pending;
  return {
    entry: { key: idempotencyKey, method, amountPaise: amount, requestedAmountPaise: explicit ? amountPaise : null },
    fullyPaid,
    nextStatus: fullyPaid ? 'paid' : 'partially_paid',
  };
}

function planRefund(order, { amountPaise, reason, key }) {
  moneyAmount(amountPaise, 'Refund amount');
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 200) {
    throw problem(400, 'Provide a refund reason up to 200 characters.');
  }
  const normalized = reason.trim();
  const idempotencyKey = operationKey(key, true, scopes.REFUND);
  const previous = order.refunds?.find((refund) => refund.key === idempotencyKey);
  if (previous) {
    if (previous.amountPaise !== amountPaise || previous.reason !== normalized) {
      throw problem(409, 'This refund key was already used for a different refund.');
    }
    return { replay: true };
  }
  if (!['paid', 'partially_refunded'].includes(order.paymentStatus)) {
    throw problem(409, 'Only fully paid orders with a refundable balance can be refunded.');
  }
  const remainingRefundable = (order.paidPaise ?? 0) - (order.refundedPaise ?? 0);
  if (amountPaise > remainingRefundable) throw problem(409, 'Refund amount exceeds the refundable balance.');
  return {
    entry: { key: idempotencyKey, amountPaise, reason: normalized },
    nextStatus: amountPaise === remainingRefundable ? 'refunded' : 'partially_refunded',
  };
}

function equalSplit(order, count) {
  if (typeof count !== 'string' || !/^([2-9]|1[0-9]|20)$/.test(count)) {
    throw problem(400, 'Choose a party size from 2 to 20.');
  }
  const n = Number(count);
  const each = Math.floor(order.totalPaise / n);
  const extra = order.totalPaise % n;
  return {
    mode: 'equal',
    shares: Array.from({ length: n }, (_, i) => ({ label: `Guest ${i + 1}`, totalPaise: each + (i < extra ? 1 : 0) })),
  };
}

function itemSplit(order, groups) {
  const lines = order.items;
  if (!Array.isArray(groups) || groups.length < 2 || groups.length > 20 ||
    groups.some((group) => !Array.isArray(group) || !group.length || group.length > lines.length)) {
    throw problem(400, 'Submit 2 to 20 non-empty groups of order-line indexes.');
  }
  const indexes = groups.flat();
  if (indexes.some((i) => !Number.isInteger(i) || i < 0 || i >= lines.length) ||
    indexes.length !== lines.length || new Set(indexes).size !== lines.length) {
    throw problem(400, 'Assign every order line to exactly one group.');
  }
  const total = BigInt(order.totalPaise);
  const subtotal = BigInt(order.subtotalPaise);
  let cumulative = 0n;
  let previouslyAllocated = 0n;
  const shares = groups.map((group, i) => {
    cumulative += group.reduce((sum, index) => sum + BigInt(lines[index].lineTotalPaise), 0n);
    const allocated = subtotal ? (total * cumulative + subtotal / 2n) / subtotal : 0n;
    const amount = allocated - previouslyAllocated;
    previouslyAllocated = allocated;
    return { label: `Guest ${i + 1}`, totalPaise: Number(amount), lineIndexes: group };
  });
  return { mode: 'items', shares };
}

module.exports = { getBalance, planPayment, planRefund, equalSplit, itemSplit };
