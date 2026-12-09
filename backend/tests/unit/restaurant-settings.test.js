const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const express = require('express');
const { RestaurantSettings, SETTINGS_ID } = require('../../src/models/restaurant-settings.model');
const { validateSettingsPatch } = require('../../src/controllers/admin/restaurant-settings.controller');
const {
  publicRestaurantSettingsRouter, createRestaurantSettingsRouter,
} = require('../../src/routes/restaurant-settings.routes');

test('settings changes are partial, normalized and allow clearing optional values', () => {
  assert.deepEqual(validateSettingsPatch({
    name: ' Saffron ',
    gstNumber: ' 24abcde1234f1z5 ',
    openingHours: ' 11:00–22:00 ',
    logoUrl: '',
  }), { name: 'Saffron', gstNumber: '24ABCDE1234F1Z5', openingHours: '11:00–22:00', logoUrl: '' });

  for (const payload of [{}, { currency: 'USD' }, { gstNumber: 'bad' }, { name: ' ' }, { logoUrl: 'javascript:test()' }]) {
    assert.throws(() => validateSettingsPatch(payload), { status: 400 });
  }
});

test('settings document is a fixed singleton, with INR denomination', async () => {
  const settings = new RestaurantSettings();
  assert.equal(settings._id, SETTINGS_ID);
  assert.equal(settings.currency, 'INR');
  await settings.validate();
  await assert.rejects(new RestaurantSettings({ _id: 'another' }).validate(),
    (error) => Boolean(error.errors._id));
});

test('settings HTTP reads return defaults; only admin can update; public omits GST', async (t) => {
  let saved = null;
  t.mock.method(RestaurantSettings, 'findById', (key) => {
    assert.equal(key, SETTINGS_ID);
    return { lean: async () => saved };
  });

  t.mock.method(RestaurantSettings, 'findByIdAndUpdate', (key, { $set }, options) => {
    assert.equal(key, SETTINGS_ID);
    assert.equal(options.upsert, true);
    assert.equal(options.runValidators, true);
    saved = { ...saved, ...$set, _id: SETTINGS_ID, internalNote: 'never return' };
    return { lean: async () => saved };
  });

  const app = express();
  app.use(express.json());
  app.use('/api/public', publicRestaurantSettingsRouter);
  app.use('/api/staff', createRestaurantSettingsRouter((role) => (req, res, next) => {
    if (req.get('x-test-role') !== role) return res.status(403).json({ message: 'Forbidden' });
    next();
  }));
  app.use((error, _req, res, _next) => res.status(error.status || 500).json({ message: error.message }));

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise((resolve) => server.close(resolve)));
  const base = `http://127.0.0.1:${server.address().port}`;

  const initial = await (await fetch(`${base}/api/public/settings`)).json();
  assert.equal(initial.settings.currency, 'INR');
  assert.equal(initial.settings.name, 'QR Restaurant');

  const patch = async (role, body) => fetch(`${base}/api/staff/settings`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', 'x-test-role': role },
    body: JSON.stringify(body),
  });
  const denied = await patch('kitchen', { name: 'Cannot change this' });
  assert.equal(denied.status, 403);
  await denied.json();
  const adminChange = await patch('admin', { name: 'Saffron', gstNumber: '24ABCDE1234F1Z5' });
  assert.equal(adminChange.status, 200);
  assert.equal((await adminChange.json()).settings.gstNumber, '24ABCDE1234F1Z5');

  const result = await (await fetch(`${base}/api/public/settings`)).json();
  assert.deepEqual(result.settings, {
    name: 'Saffron', logoUrl: '', address: '', openingHours: '', currency: 'INR',
  });
});
