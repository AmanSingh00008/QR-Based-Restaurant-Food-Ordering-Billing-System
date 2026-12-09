const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const MenuItem = require('../../src/models/menu-item.model');
const LegacyMenuItem = require('../../src/models/menuItem.models');
const Table = require('../../src/models/table.model');
const { validateMenuItem, validateTable, validTableToken } = require('../../src/services/catalog-validation');
const { publicCatalogRouter, createStaffCatalogRouter } = require('../../src/routes/catalog.routes');

const id = '507f1f77bcf86cd799439011';
const token = 'demo-table-1';
const body = {
  name: ' Pineapple Soda ', category: ' Drinks ', pricePaise: 9000,
  variants: [{ name: ' Large ', deltaPaise: 2000 }], modifiers: [{ name: 'Mint', deltaPaise: 0 }],
};

test('normalizes valid menu data without mutating inputs', () => {
  assert.deepEqual(validateMenuItem(body), {
    name: 'Pineapple Soda', category: 'Drinks', pricePaise: 9000,
    variants: [{ name: 'Large', deltaPaise: 2000 }], modifiers: [{ name: 'Mint', deltaPaise: 0 }],
  });
  assert.equal(body.name, ' Pineapple Soda ');
  assert.deepEqual(validateMenuItem({ available: false }, { partial: true }), { available: false });
});

test('rejects fractional money, duplicate or oversized choices, and unknown/empty patches', () => {
  const invalid = [
    { ...body, pricePaise: 1.5 },
    { ...body, pricePaise: '9000' },
    { ...body, available: 'false' },
    { ...body, variants: Array.from({ length: 21 }, (_, i) => ({ name: String(i), deltaPaise: 0 })) },
    { ...body, modifiers: [{ name: 'Mint', deltaPaise: 100 }, { name: 'mint', deltaPaise: 0 }] },
    { ...body, token },
  ];

  for (const data of invalid) assert.throws(() => validateMenuItem(data), { status: 400 });
  assert.throws(() => validateMenuItem({}, { partial: true }), { status: 400 });
});

test('accepts capacity and inactive table changes but never writable QR codes', () => {
  assert.deepEqual(validateTable({ name: ' Table 2 ', capacity: 6 }), { name: 'Table 2', capacity: 6 });
  assert.deepEqual(validateTable({ active: false }, { partial: true }), { active: false });
  assert.throws(() => validateTable({ name: '2', capacity: 0 }), { status: 400 });
  assert.throws(() => validateTable({ token }, { partial: true }), { status: 400 });
  assert.equal(validTableToken(token), true);
  assert.equal(validTableToken('invalid/token'), false);
});

test('menu metadata supports dietary labels and preparation estimates, and rejects unsafe image URLs', () => {
  assert.deepEqual(validateMenuItem({
    tags: [' Vegan '], allergens: ['Peanuts'], imageUrl: 'https://example.com/food.jpg', prepMinutes: 15,
  }, { partial: true }), {
    tags: ['Vegan'], allergens: ['Peanuts'], imageUrl: 'https://example.com/food.jpg', prepMinutes: 15,
  });
  for (const imageUrl of ['javascript:alert(1)', '//example.com/image.png', 'https://user:password@example.com/pic']) {
    assert.throws(() => validateMenuItem({ imageUrl }, { partial: true }), { status: 400 });
  }
});

test('model validations support defaults, unique token indexes and bounded choices', async () => {
  const first = new Table({ name: 'Table 1' });
  const second = new Table({ name: 'Table 2' });
  await first.validate();
  assert.equal(first.capacity, 4);
  assert.equal(first.active, true);
  assert.match(first.token, /^[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first.token, second.token);
  assert.ok(Table.schema.indexes().some(([keys, options]) => keys.token === 1 && options.unique));

  assert.equal(MenuItem, LegacyMenuItem);
  await new MenuItem(validateMenuItem(body)).validate();
  await assert.rejects(new MenuItem({ name: 'Soup', category: 'Lunch', pricePaise: 4.5 }).validate(),
    (error) => Boolean(error.errors.pricePaise));
});

test('catalog through Express: public route does not leak tokens; staff routes enforce role', async (t) => {
  const rawTable = { _id: id, name: 'Table 1', token, active: true, capacity: 4 };
  const rawMenu = { _id: id, ...validateMenuItem(body), available: true };
  t.mock.method(Table, 'findOne', (where) => ({
    select: () => ({ lean: async () => where.token === rawTable.token && where.active && rawTable.active ? rawTable : null }),
  }));
  t.mock.method(MenuItem, 'find', () => ({
    sort: () => ({ lean: async () => [rawMenu] }),
  }));
  t.mock.method(Table, 'findByIdAndUpdate', (queryId, update, options) => ({
    lean: async () => {
      assert.equal(queryId, id);
      assert.equal(options.runValidators, true);
      Object.assign(rawTable, update.$set);
      return rawTable;
    },
  }));

  const app = express();
  app.use(express.json());
  app.use('/api/public', publicCatalogRouter);
  app.use('/api/staff', createStaffCatalogRouter((...allowed) => (req, res, next) => {
    if (!allowed.includes(req.get('x-test-role'))) return res.status(403).json({ message: 'Forbidden' });
    next();
  }));
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ message: error.message }));

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const menu = await fetch(`${base}/api/public/tables/${token}/menu`);
  assert.equal(menu.status, 200);
  assert.equal(menu.headers.get('cache-control'), 'no-store');
  const menuData = await menu.json();
  assert.deepEqual(menuData.table, { id, name: 'Table 1' });
  assert.equal(menuData.items[0].pricePaise, 9000);
  assert.deepEqual(menuData.items[0].variants, [{ name: 'Large', deltaPaise: 2000 }]);

  const denied = await fetch(`${base}/api/staff/menu`, { headers: { 'x-test-role': 'cashier' } });
  assert.equal(denied.status, 403);
  await denied.json();

  const rotate = await fetch(`${base}/api/staff/tables/${id}/rotate-token`, {
    method: 'POST', headers: { 'x-test-role': 'admin' },
  });
  assert.equal(rotate.status, 200);
  const { table } = await rotate.json();
  assert.notEqual(table.token, token);
  assert.match(table.token, /^[A-Za-z0-9_-]{43}$/);

  const oldMenu = await fetch(`${base}/api/public/tables/${token}/menu`);
  assert.equal(oldMenu.status, 404);
  assert.deepEqual(await oldMenu.json(), { message: 'Table not found or inactive' });
  const newMenu = await fetch(`${base}/api/public/tables/${table.token}/menu`);
  assert.equal(newMenu.status, 200);
  assert.deepEqual((await newMenu.json()).table, { id, name: 'Table 1' });

  const inactive = await fetch(`${base}/api/staff/tables/${id}`, {
    method: 'PATCH', headers: { 'x-test-role': 'admin', 'content-type': 'application/json' },
    body: JSON.stringify({ active: false, capacity: 6 }),
  });
  assert.equal(inactive.status, 200);
  assert.equal((await inactive.json()).table.capacity, 6);
  const inactiveMenu = await fetch(`${base}/api/public/tables/${table.token}/menu`);
  assert.equal(inactiveMenu.status, 404);
  await inactiveMenu.json();
});
