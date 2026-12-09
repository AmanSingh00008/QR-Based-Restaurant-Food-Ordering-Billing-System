const assert = require('node:assert/strict');
const test = require('node:test');
const { randomUUID } = require('node:crypto');

const testMongo = process.env.TEST_MONGODB_URI;
test('order lifecycle: table-scoped retry, kitchen sequence, manual receipt and reporting', { skip: !testMongo }, async (t) => {
  const express = require('express');
  const mongoose = require('mongoose');
  const MenuItem = require('../../src/models/menu-item.model');
  const Order = require('../../src/models/order.model');
  const Table = require('../../src/models/table.model');
  const { createPublicOrdersRouter, createStaffOrdersRouter } = require('../../src/routes/order.routes');
  await mongoose.connect(testMongo, { dbName: `restaurant_test_${randomUUID().replaceAll('-', '')}` });
  t.after(async () => {
    try { await mongoose.connection.dropDatabase(); }
    finally { await mongoose.disconnect(); }
  });
  await Promise.all([MenuItem.init(), Order.init(), Table.init()]);

  const updates = [];
  const options = { taxBps: 500, publishOrderUpdate: (update) => updates.push(update) };
  const roles = (...allowed) => (req, res, next) => {
    if (!allowed.includes(req.get('X-Test-Role'))) return res.status(403).json({ message: 'Forbidden' });
    req.user = { id: 'test-staff' };
    next();
  };
  const app = express();
  app.use(express.json());
  app.use('/api/public/tables/:token/orders', createPublicOrdersRouter(options));
  app.use('/api/staff', createStaffOrdersRouter(roles, options));
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ message: error.message }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise((resolve, reject) => server.once('listening', resolve).once('error', reject));
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  async function request(path, { method = 'GET', body, role, key } = {}) {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (role) headers['X-Test-Role'] = role;
    if (key) headers['Idempotency-Key'] = key;
    const response = await fetch(base + path, { method, headers, body: JSON.stringify(body) });
    return { status: response.status, ...(await response.json()) };
  }

  const [table, other] = await Table.create([{ name: 'Window' }, { name: 'Patio' }]);
  const item = await MenuItem.create({ name: 'Tea', category: 'Drinks', pricePaise: 5000, available: true });
  const key = randomUUID();
  const line = { itemId: String(item._id), quantity: 1 };
  const payload = { items: [line, { ...line, note: 'No sugar' }] };
  let ordersPath = `/api/public/tables/${table.token}/orders`;
  const both = await Promise.all([1, 2].map(() => request(ordersPath, { method: 'POST', body: payload, key })));
  assert.deepEqual(both.map(({ status }) => status).sort(), [200, 201], JSON.stringify(both));
  assert.equal(both[0].order.id, both[1].order.id);
  const { id } = both[0].order;
  assert.equal(both[0].order.totalPaise, 10500);
  const wrongTable = await request(`/api/public/tables/${other.token}/orders/${id}`);
  assert.equal(wrongTable.status, 404);

  const collision = await request(ordersPath, { method: 'POST', key, body: { items: [{ ...payload.items[0], quantity: 1 }] } });
  assert.equal(collision.status, 409);
  await MenuItem.updateOne({ _id: item._id }, { $set: { pricePaise: 5555 } });
  assert.equal((await request(`${ordersPath}/${id}/bill`)).bill.totalPaise, 10500);

  const orderRoute = `/api/staff/orders/${id}`;
  const transferred = await request(`${orderRoute}/table`, {
    method: 'PATCH', role: 'admin', body: { tableId: String(other._id), reason: 'Guests moved outside' },
  });
  assert.equal(transferred.status, 200, JSON.stringify(transferred));
  assert.equal(transferred.order.tableId, String(other._id));
  assert.equal((await request(`${ordersPath}/${id}`)).status, 404);
  assert.equal((await request(ordersPath, { method: 'POST', key, body: payload })).status, 409);
  ordersPath = `/api/public/tables/${other.token}/orders`;
  assert.equal((await request(`${ordersPath}/${id}`)).order.tableName, 'Patio');
  const equal = await request(`${orderRoute}/split?count=4`, { role: 'cashier' });
  assert.deepEqual(equal.split.shares.map(({ totalPaise }) => totalPaise), [2625, 2625, 2625, 2625]);
  const grouped = await request(`${orderRoute}/split`, { method: 'POST', role: 'cashier', body: { groups: [[0], [1]] } });
  assert.deepEqual(grouped.split.shares.map(({ totalPaise }) => totalPaise), [5250, 5250]);
  const unpaid = await request(`${orderRoute}/payment`, { method: 'PATCH', role: 'cashier', body: { method: 'cash' } });
  assert.equal(unpaid.status, 409);
  const forbidden = await request(`${orderRoute}/status`, { method: 'PATCH', role: 'cashier', body: { status: 'accepted' } });
  assert.equal(forbidden.status, 403);
  const invalid = await request(`${orderRoute}/status`, { method: 'PATCH', role: 'kitchen', body: { status: 'ready' } });
  assert.equal(invalid.status, 409);
  for (const status of ['accepted', 'preparing', 'ready', 'served']) {
    const result = await request(`${orderRoute}/status`, { method: 'PATCH', role: 'kitchen', body: { status } });
    assert.equal(result.status, 200, JSON.stringify(result));
    assert.equal(result.order.status, status);
  }
  const firstPaymentKey = randomUUID();
  const firstPayment = () => request(`${orderRoute}/payment`, {
    method: 'PATCH', role: 'cashier', key: firstPaymentKey, body: { method: 'terminal', amountPaise: 5000 },
  });
  const partial = await firstPayment();
  assert.equal(partial.order.paymentStatus, 'partially_paid');
  assert.equal(partial.order.balancePaise, 5500);
  assert.equal((await firstPayment()).order.paidPaise, 5000);
  const pay = (method) => request(`${orderRoute}/payment`, { method: 'PATCH', role: 'cashier', body: { method } });
  const paidTwice = await Promise.all([pay('cash'), pay('cash')]);
  assert.ok(paidTwice.every(({ status }) => status === 200), JSON.stringify(paidTwice));
  assert.equal(paidTwice[0].order.receiptNumber, paidTwice[1].order.receiptNumber);
  assert.equal((await pay('terminal')).status, 409);
  const receipt = await request(`${ordersPath}/${id}/bill`);
  assert.match(receipt.bill.receiptNumber, /^RCPT-\d{8}$/);
  assert.equal(receipt.bill.paymentStatus, 'paid');
  assert.equal(receipt.bill.payments.length, 2);
  const report = await request('/api/staff/reports', { role: 'cashier' });
  assert.deepEqual(report.report, { orders: 1, paidOrders: 1, revenuePaise: 10500 });
  const refundKey = randomUUID();
  const refundBody = { amountPaise: 500, reason: 'Recorded external refund' };
  const refund = (role) => request(`${orderRoute}/refund`, { method: 'PATCH', role, key: refundKey, body: refundBody });
  assert.equal((await refund('cashier')).status, 403);
  const refunded = await refund('admin');
  assert.equal(refunded.order.paymentStatus, 'partially_refunded');
  assert.equal((await refund('admin')).order.refundedPaise, 500);
  const net = await request('/api/staff/reports', { role: 'cashier' });
  assert.equal(net.report.revenuePaise, 10000);
  assert.equal(updates.filter(({ event }) => event === 'order.created').length, 1);
  assert.equal(updates.filter(({ event }) => event === 'order.payment.recorded').length, 2);
  assert.equal(updates.filter(({ event }) => event === 'order.refund.recorded').length, 1);
});
