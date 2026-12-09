const crypto = require('node:crypto');
const Order = require('../models/order.model');
const Table = require('../models/table.model');
const MenuItem = require('../models/menu-item.model');
const { calculateOrder, normalizeOrderItems, problem } = require('../utils/pricing');
const { ORDER_STATUSES, assertTransition, validateCancellationReason } = require('./order-workflow');
const { getBalance, planPayment, planRefund } = require('./order-billing');

const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const safeToken = /^[A-Za-z0-9_-]{8,128}$/;

function ensureOrderId(id) {
  if (typeof id !== 'string' || !uuid.test(id)) throw problem(404, 'Order not found.');
  return id.toLowerCase();
}

async function requireTable(token) {
  if (typeof token !== 'string' || !safeToken.test(token)) throw problem(404, 'Table not found.');
  const table = await Table.findOne({ token, active: true }).select('_id name').lean();
  if (!table) throw problem(404, 'Table not found or inactive.');
  return table;
}

async function requireOrder(id, filter = {}) {
  const order = await Order.findOne({ _id: ensureOrderId(id), ...filter });
  if (!order) throw problem(404, 'Order not found.');
  return order;
}

function serializeOrder(order, { staff = false } = {}) {
  return {
    id: String(order._id),
    ...(staff ? { tableId: String(order.tableId) } : {}),
    tableName: order.tableName,
    status: order.status,
    items: order.items.map((item) => ({
      itemId: String(item.itemId),
      name: item.name,
      kitchenStation: item.kitchenStation || 'Kitchen',
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      lineTotalPaise: item.lineTotalPaise,
      variant: item.variant ? { name: item.variant.name, deltaPaise: item.variant.deltaPaise } : null,
      modifiers: item.modifiers.map(({ name, deltaPaise }) => ({ name, deltaPaise })),
      note: item.note,
    })),
    subtotalPaise: order.subtotalPaise,
    discountPaise: order.discountPaise ?? 0,
    discountBps: order.discountBps ?? 0,
    serviceChargePaise: order.serviceChargePaise ?? 0,
    serviceBps: order.serviceBps ?? 0,
    taxPaise: order.taxPaise,
    taxBps: order.taxBps,
    totalPaise: order.totalPaise,
    paymentStatus: order.paymentStatus,
    paidPaise: order.paidPaise ?? 0,
    balancePaise: getBalance(order),
    refundedPaise: order.refundedPaise ?? 0,
    paymentMethod: order.paymentMethod,
    paidAt: order.paidAt,
    receiptNumber: order.receiptNumber,
    cancellationReason: order.status === 'cancelled' ? order.events?.findLast((event) => event.to === 'cancelled')?.reason : undefined,
    createdAt: order.createdAt,
    updatedAt: order.updatedAt,
  };
}

function serializeBill(order) {
  const { id: orderId, status, taxBps, createdAt, updatedAt, cancellationReason, ...bill } = serializeOrder(order);
  const payments = (order.payments ?? []).map(({ method, amountPaise, at }) => ({ method, amountPaise, at }));
  const refunds = (order.refunds ?? []).map(({ amountPaise, at }) => ({ amountPaise, at }));
  return { orderId, status, taxBps, createdAt, ...bill, payments, refunds };
}

function validateKey(key) {
  if (typeof key !== 'string' || !/^[A-Za-z0-9._~-]{8,128}$/.test(key)) {
    throw problem(400, 'A valid Idempotency-Key header is required.');
  }
  return key;
}

function requestHash(lines) {
  return crypto.createHash('sha256').update(JSON.stringify(lines)).digest('hex');
}

function replayOrder(order, requestFingerprint, tableId) {
  if (String(order.tableId) !== String(tableId)) throw problem(409, 'This order was moved. Ask staff for the updated table link.');
  if (order.requestFingerprint !== requestFingerprint) {
    throw problem(409, 'This idempotency key was already used for a different order.');
  }
  return { order, created: false };
}

async function placeOrder(token, rawItems, key, rates = {}) {
  const idempotencyKey = validateKey(key);
  const lines = normalizeOrderItems(rawItems);
  const requestFingerprint = requestHash(lines);
  const table = await requireTable(token);
  const findReplay = () => Order.findOne({ originalTableId: table._id, idempotencyKey }).select('+requestFingerprint');
  const existing = await findReplay();
  if (existing) return replayOrder(existing, requestFingerprint, table._id);

  const ids = [...new Set(lines.map((item) => item.itemId))];
  const menuItems = await MenuItem.find({ _id: { $in: ids } }).select('name kitchenStation pricePaise available variants modifiers').lean();
  const price = calculateOrder(lines, menuItems, rates);
  try {
    const order = await Order.create({
      tableId: table._id, originalTableId: table._id, tableName: table.name, idempotencyKey, requestFingerprint,
      ...price,
      events: [{ type: 'placed', to: 'placed' }],
    });
    return { order, created: true };
  } catch (error) {
    if (error?.code !== 11000) throw error;
    const concurrent = await findReplay();
    if (!concurrent) throw error;
    return replayOrder(concurrent, requestFingerprint, table._id);
  }
}

async function getTableOrder(token, id) {
  const table = await requireTable(token);
  return requireOrder(id, { tableId: table._id });
}

async function listOrders(status) {
  if (status !== undefined && (typeof status !== 'string' || !ORDER_STATUSES.includes(status))) {
    throw problem(400, 'Choose a valid order status.');
  }
  const filter = status ? { status } : {};
  return Order.find(filter).sort({ createdAt: -1, _id: -1 }).limit(100).lean();
}

async function updateOrderStatus(id, status, reason, actorId) {
  const current = await requireOrder(id);
  assertTransition(current.status, status, current.paymentStatus);
  const cancellationReason = validateCancellationReason(reason, status);
  const order = await Order.findOneAndUpdate(
    { _id: current._id, status: current.status, paymentStatus: current.paymentStatus },
    {
      $set: { status },
      $push: { events: { type: 'status', from: current.status, to: status, reason: cancellationReason, actorId } },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!order) throw problem(409, 'This order changed. Refresh it before trying again.');
  return order;
}

async function recordOrderPayment(id, input, actorId) {
  const current = await requireOrder(id);
  const plan = planPayment(current, input);
  if (plan.replay) return { order: current, changed: false };
  if (!plan.fullyPaid && current.payments.length >= 99) {
    throw problem(409, 'At most 100 payments are supported. Settle the remaining balance together.');
  }
  const at = new Date();
  const settlement = plan.fullyPaid ? { paidAt: at, receiptNumber: await Order.nextReceiptNumber() } : {};
  const order = await Order.findOneAndUpdate(
    { _id: current._id, status: 'served', financialRevision: current.financialRevision },
    {
      $set: { paymentStatus: plan.nextStatus, paymentMethod: plan.entry.method, ...settlement },
      $inc: { paidPaise: plan.entry.amountPaise, financialRevision: 1 },
      $push: {
        payments: { ...plan.entry, actorId, at },
        events: { type: 'payment', from: current.paymentStatus, to: plan.nextStatus, actorId, at },
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (order) return { order, changed: true };
  const latest = await requireOrder(id);
  if (planPayment(latest, input).replay) return { order: latest, changed: false };
  throw problem(409, 'This order changed. Refresh it before trying again.');
}

async function recordOrderRefund(id, input, actorId) {
  const current = await requireOrder(id);
  const plan = planRefund(current, input);
  if (plan.replay) return { order: current, changed: false };
  if (plan.nextStatus !== 'refunded' && current.refunds.length >= 99) {
    throw problem(409, 'At most 100 refunds are supported. Record the remaining amount together.');
  }
  const at = new Date();
  const order = await Order.findOneAndUpdate(
    { _id: current._id, financialRevision: current.financialRevision },
    {
      $set: { paymentStatus: plan.nextStatus },
      $inc: { refundedPaise: plan.entry.amountPaise, financialRevision: 1 },
      $push: {
        refunds: { ...plan.entry, actorId, at },
        events: { type: 'refund', from: current.paymentStatus, to: plan.nextStatus, reason: plan.entry.reason, actorId, at },
      },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (order) return { order, changed: true };
  const latest = await requireOrder(id);
  if (planRefund(latest, input).replay) return { order: latest, changed: false };
  throw problem(409, 'This order changed. Refresh it before trying again.');
}

async function transferOrder(id, targetTableId, reason, actorId) {
  if (typeof targetTableId !== 'string' || !/^[a-f\d]{24}$/i.test(targetTableId)) {
    throw problem(400, 'Choose a valid destination table.');
  }
  if (typeof reason !== 'string' || !reason.trim() || reason.length > 200) {
    throw problem(400, 'Provide a table transfer reason up to 200 characters.');
  }
  const current = await requireOrder(id);
  if (current.paymentStatus !== 'pending' ||
    ['served', 'cancelled'].includes(current.status) || current.tableRevision >= 25) {
    throw problem(409, 'This order can no longer be transferred.');
  }
  const table = await Table.findOne({ _id: targetTableId, active: true }).select('_id name').lean();
  if (!table) throw problem(404, 'Destination table not found or inactive.');
  if (String(table._id) === String(current.tableId)) throw problem(409, 'The order already belongs to this table.');
  const order = await Order.findOneAndUpdate(
    { _id: current._id, status: current.status, paymentStatus: 'pending', tableRevision: current.tableRevision },
    {
      $set: { tableId: table._id, tableName: table.name },
      $inc: { tableRevision: 1 },
      $push: { events: { type: 'transfer', from: String(current.tableId), to: String(table._id), reason: reason.trim(), actorId } },
    },
    { returnDocument: 'after', runValidators: true },
  );
  if (!order) throw problem(409, 'This order changed. Refresh it before trying again.');
  return order;
}

async function getSalesReport() {
  const [report] = await Order.aggregate([{
    $group: {
      _id: null,
      orders: { $sum: 1 },
      paidOrders: { $sum: { $cond: [{ $in: ['$paymentStatus', ['paid', 'partially_refunded', 'refunded']] }, 1, 0] } },
      revenuePaise: { $sum: { $subtract: [{ $ifNull: ['$paidPaise', 0] }, { $ifNull: ['$refundedPaise', 0] }] } },
    },
  }, { $project: { _id: 0, orders: 1, paidOrders: 1, revenuePaise: 1 } }]);
  return report ?? { orders: 0, paidOrders: 0, revenuePaise: 0 };
}

module.exports = {
  placeOrder, getTableOrder, requireOrder, listOrders, updateOrderStatus, recordOrderPayment,
  recordOrderRefund, transferOrder, getSalesReport, serializeBill, serializeOrder,
};
