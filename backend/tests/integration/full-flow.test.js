const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { test } = require('node:test');

const enabled = process.env.QR_E2E === '1';
const STAFF_PASSWORD = 'Local fixture password #42';

function testOrigin() {
  const origin = new URL(process.env.TEST_API_URL || 'http://127.0.0.1:4000');
  if (!['127.0.0.1', 'localhost', '[::1]'].includes(origin.hostname) ||
      origin.protocol !== 'http:' || origin.pathname !== '/' || origin.search ||
      origin.hash || origin.username || origin.password) {
    throw new Error('TEST_API_URL must be a local HTTP origin for a disposable fixture API.');
  }
  return origin.origin;
}

function api(origin) {
  return async (path, { method = 'GET', status = 200, token, body, key, headers } = {}) => {
    const response = await fetch(`${origin}${path}`, {
      method,
      redirect: 'error',
      signal: AbortSignal.timeout(7000),
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(key ? { 'Idempotency-Key': key } : {}),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const data = response.status === 204 ? undefined : await response.json();
    assert.equal(response.status, status, `${method} ${path} returned ${response.status}: ${data?.message ?? ''}`);
    return data;
  };
}

async function openOrderEvents(origin, token) {
  const response = await fetch(`${origin}/api/staff/events`, {
    redirect: 'error',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(12000),
  });
  assert.equal(response.status, 200);
  assert.match(response.headers.get('Content-Type'), /^text\/event-stream/);
  return response.body.getReader();
}

async function readOrderEvent(reader, orderId) {
  const decoder = new TextDecoder();
  let pending = '';
  while (true) {
    const { done, value } = await reader.read();
    assert.equal(done, false, 'Order event stream ended without the order event');
    pending += decoder.decode(value, { stream: true });
    const frames = pending.split('\n\n');
    pending = frames.pop();
    for (const frame of frames) {
      const line = frame.split('\n').find((entry) => entry.startsWith('data: '));
      if (!line) continue;
      const data = JSON.parse(line.slice(6));
      if (data.orderId === orderId) return data;
    }
  }
}

test('restaurant HTTP flow against disposable MongoDB and Redis', { skip: !enabled, timeout: 45000 }, async (t) => {
  const origin = testOrigin();
  const request = api(origin);
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  assert.ok(ADMIN_EMAIL && ADMIN_PASSWORD, 'Set seed admin credentials and use a disposable database.');
  const suffix = randomUUID().slice(0, 12);
  const fixtureName = (kind) => `E2E ${kind} ${suffix}`;
  const login = (email, password) =>
    request('/api/staff/login', { method: 'POST', body: { email, password } });

  assert.equal((await request('/health')).status, 'ok');
  await request('/api/staff/orders', { status: 401 });
  const admin = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
  assert.equal(admin.user.role, 'admin');
  assert.ok(admin.token);

  const roleTokens = {};
  for (const role of ['kitchen', 'cashier']) {
    const email = `${role}+${suffix}@fixture.example`;
    const { user } = await request('/api/staff/users', {
      method: 'POST', status: 201, token: admin.token,
      body: { name: fixtureName(role), email, role, password: STAFF_PASSWORD },
    });
    assert.equal(user.role, role);
    assert.equal(user.passwordHash, undefined);
    roleTokens[role] = (await login(email, STAFF_PASSWORD)).token;
  }
  await request('/api/staff/menu', { token: roleTokens.kitchen, status: 403 });
  await request('/api/staff/reports', { token: roleTokens.kitchen, status: 403 });

  const initial = (await request('/api/staff/reports', { token: roleTokens.cashier })).report;
  const createTable = (name) => request('/api/staff/tables', {
    method: 'POST', status: 201, token: admin.token, body: { name, capacity: 4 },
  });

  const { table } = await createTable(fixtureName('Table'));
  const { table: other } = await createTable(fixtureName('Other Table'));
  assert.notEqual(table.token, other.token);
  const publicTable = (token) => `/api/public/tables/${encodeURIComponent(token)}`;
  const tablePath = publicTable(table.token);
  const billPath = (id) => `/api/staff/orders/${id}/bill`;

  const { item } = await request('/api/staff/menu', {
    method: 'POST', status: 201, token: admin.token,
    body: {
      name: fixtureName('Lime soda'),
      category: 'Drinks',
      description: 'Integration fixture only',
      available: true,
      pricePaise: 9900,
      variants: [{ name: 'Large', deltaPaise: 3100 }],
      modifiers: [{ name: 'Mint', deltaPaise: 500 }],
    },
  });
  const settingsName = fixtureName('Restaurant');
  await request('/api/staff/settings', {
    method: 'PATCH', token: admin.token, body: { name: settingsName, gstNumber: '24ABCDE1234F1Z5' },
  });
  const { settings } = await request('/api/public/settings');
  assert.equal(settings.name, settingsName);
  assert.equal(settings.gstNumber, undefined);

  const help = { method: 'POST', body: { reason: 'assistance' } };
  const { request: assistance } = await request(`${tablePath}/assistance`, help);
  assert.equal((await request(`${tablePath}/assistance`, help)).request.id, assistance.id);
  const { requests } = await request('/api/staff/assistance', { token: roleTokens.cashier });
  assert.ok(requests.some((pending) => pending.id === assistance.id && pending.status === 'pending'));
  const { request: resolution } = await request(`/api/staff/assistance/${assistance.id}`, {
    method: 'PATCH', token: roleTokens.cashier, body: { status: 'resolved' },
  });
  assert.equal(resolution.status, 'resolved');

  const { table: tableView, items: menu } = await request(`${tablePath}/menu`);
  assert.equal(tableView.name, table.name);
  assert.equal(tableView.token, undefined);
  assert.ok(menu.some((entry) => entry.id === item.id && entry.available));

  const key = randomUUID();
  const selection = { itemId: item.id, quantity: 2, variant: 'Large', modifiers: ['Mint'], note: 'No ice' };
  const standardSize = { itemId: item.id, quantity: 1 };
  const body = { items: [selection, standardSize] };
  await request(`${tablePath}/orders`, { method: 'POST', status: 400, body });
  const stream = await openOrderEvents(origin, roleTokens.kitchen);
  t.after(() => stream.cancel().catch(() => {}));
  const { order } = await request(`${tablePath}/orders`, { method: 'POST', status: 201, key, body });
  assert.equal(order.status, 'placed');
  assert.equal(order.paymentStatus, 'pending');
  assert.equal(order.items[0].unitPricePaise, 13500);
  assert.equal(order.items[0].lineTotalPaise, 27000);
  assert.equal(order.subtotalPaise, 36900);
  assert.equal(order.totalPaise, order.subtotalPaise - (order.discountPaise ?? 0) +
    (order.serviceChargePaise ?? 0) + order.taxPaise);
  const event = await readOrderEvent(stream, order.id);
  assert.equal(event.event, 'order.created');
  assert.equal(event.status, 'placed');
  await stream.cancel();

  const { order: repeated } = await request(`${tablePath}/orders`, { method: 'POST', key, body });
  assert.equal(repeated.id, order.id);
  await request(`${tablePath}/orders`, {
    method: 'POST', status: 409, key, body: { items: [{ ...selection, quantity: 1 }] },
  });
  await request(`${publicTable(other.token)}/orders/${order.id}`, { status: 404 });
  await request(`${publicTable(other.token)}/orders/${order.id}/bill`, { status: 404 });

  await request(`/api/staff/menu/${item.id}`, {
    method: 'PATCH', token: admin.token, body: { pricePaise: 99900, available: false },
  });
  await request(`${tablePath}/orders`, { method: 'POST', status: 409, key: randomUUID(), body });
  assert.equal((await request(`${tablePath}/orders/${order.id}`)).order.totalPaise, order.totalPaise);

  const statePath = `/api/staff/orders/${order.id}/status`;
  const payPath = `/api/staff/orders/${order.id}/payment`;
  await request(statePath, {
    method: 'PATCH', status: 403, token: roleTokens.cashier, body: { status: 'accepted' },
  });
  await request(statePath, {
    method: 'PATCH', status: 409, token: roleTokens.kitchen, body: { status: 'served' },
  });
  await request(payPath, {
    method: 'PATCH', status: 409, token: roleTokens.cashier, body: { method: 'cash' },
  });
  for (const status of ['accepted', 'preparing', 'ready', 'served']) {
    const updated = await request(statePath, { method: 'PATCH', token: roleTokens.kitchen, body: { status } });
    assert.equal(updated.order.status, status);
    assert.equal((await request(`${tablePath}/orders/${order.id}`)).order.status, status);
  }
  await request(payPath, {
    method: 'PATCH', status: 403, token: roleTokens.kitchen, body: { method: 'cash' },
  });
  const splitPath = `/api/staff/orders/${order.id}/split`;
  for (const { split } of [
    await request(`${splitPath}?count=3`, { token: roleTokens.cashier }),
    await request(splitPath, {
      method: 'POST', token: roleTokens.cashier, body: { groups: [[0], [1]] },
    }),
  ]) {
    assert.equal(split.shares.reduce((total, share) => total + share.totalPaise, 0), order.totalPaise);
  }
  const partialKey = randomUUID();
  const partialPayment = {
    method: 'PATCH', token: roleTokens.cashier, key: partialKey, body: { method: 'cash', amountPaise: 1234 },
  };
  const { order: partial } = await request(payPath, partialPayment);
  assert.equal(partial.paymentStatus, 'partially_paid');
  assert.equal(partial.balancePaise, order.totalPaise - 1234);
  assert.equal((await request(payPath, partialPayment)).order.paidPaise, 1234);
  await request(payPath, { ...partialPayment, status: 409, body: { method: 'cash', amountPaise: 2345 } });

  const cashierPayment = { method: 'PATCH', token: roleTokens.cashier, body: { method: 'cash' } };
  const { order: paid } = await request(payPath, cashierPayment);
  const { order: samePayment } = await request(payPath, cashierPayment);
  assert.equal(paid.paymentStatus, 'paid');
  assert.ok(paid.receiptNumber);
  assert.equal(samePayment.receiptNumber, paid.receiptNumber);
  await request(payPath, {
    method: 'PATCH', token: roleTokens.cashier, status: 409, body: { method: 'terminal' },
  });

  const { bill: staffBill } = await request(billPath(order.id), { token: roleTokens.cashier });
  const { bill: guestBill } = await request(`${tablePath}/orders/${order.id}/bill`);
  assert.equal(guestBill.receiptNumber, paid.receiptNumber);
  assert.deepEqual(guestBill, staffBill);
  assert.equal(guestBill.totalPaise, order.totalPaise);
  const { report } = await request('/api/staff/reports', { token: roleTokens.cashier });
  assert.equal(report.orders, initial.orders + 1);
  assert.equal(report.paidOrders, initial.paidOrders + 1);
  assert.equal(report.revenuePaise, initial.revenuePaise + paid.totalPaise);

  const refundPath = `/api/staff/orders/${order.id}/refund`;
  const refundRequest = {
    method: 'PATCH', token: admin.token, key: randomUUID(),
    body: { amountPaise: 1200, reason: 'Local integration fixture' },
  };
  await request(refundPath, { ...refundRequest, status: 403, token: roleTokens.cashier });
  const { order: partialRefund } = await request(refundPath, refundRequest);
  assert.equal(partialRefund.paymentStatus, 'partially_refunded');
  assert.equal(partialRefund.refundedPaise, 1200);
  assert.equal((await request(refundPath, refundRequest)).order.refundedPaise, 1200);
  const { order: fullRefund } = await request(refundPath, {
    ...refundRequest, key: randomUUID(), body: { ...refundRequest.body, amountPaise: paid.totalPaise - 1200 },
  });
  assert.equal(fullRefund.paymentStatus, 'refunded');
  assert.equal(fullRefund.refundedPaise, paid.totalPaise);
  assert.equal((await request('/api/staff/reports', { token: roleTokens.cashier })).report.revenuePaise, initial.revenuePaise);

  const { table: rotated } = await request(`/api/staff/tables/${other.id}/rotate-token`, {
    method: 'POST', token: admin.token,
  });
  assert.notEqual(rotated.token, other.token);
  await request(`${publicTable(other.token)}/menu`, { status: 404 });
  assert.equal((await request(`${publicTable(rotated.token)}/menu`)).table.name, other.name);

  await request('/api/staff/logout', { method: 'POST', status: 204, token: roleTokens.cashier });
  await request('/api/staff/reports', { token: roleTokens.cashier, status: 401 });
});
