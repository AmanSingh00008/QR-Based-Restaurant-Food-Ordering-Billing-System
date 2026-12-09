const { test } = require('node:test');
const assert = require('node:assert/strict');
const { sessions } = require('../../src/services/session');
const { hashPassword, verifyPassword } = require('../../src/utils/password');
const { readConfig } = require('../../src/config/env');

test('password hashes use a random salt and verify only the matching password', async () => {
  const first = await hashPassword('a valid password');
  const second = await hashPassword('a valid password');
  assert.notEqual(first, second);
  assert.equal(await verifyPassword('a valid password', first), true);
  assert.equal(await verifyPassword('bad password', first), false);
  assert.equal(await verifyPassword('a valid password', 'broken'), false);
});

test('session keys store token digests, not bearer tokens, with an expiry', async () => {
  const data = new Map();
  const redis = {
    async set(key, value, options) { data.set(key, value); assert.equal(options.EX, 300); },
    async get(key) { return data.get(key); },
    async del(key) { data.delete(key); },
  };
  const store = sessions(redis, 'test', 300);
  const token = await store.create('staff-id');
  assert.match(token, /^[A-Za-z0-9_-]{43}$/);
  assert.match([...data.keys()][0], /^test:session:[a-f0-9]{64}$/);
  assert.equal(await store.get(token), 'staff-id');
  await store.revoke(token);
  assert.equal(await store.get(token), undefined);
});

test('configuration forbids invalid rates and missing production dependencies', () => {
  assert.equal(readConfig({}).port, 4000);
  assert.equal(readConfig({ ORDER_TAX_BPS: '500' }).taxBps, 500);
  assert.throws(() => readConfig({ ORDER_TAX_BPS: '-1' }));
  assert.throws(() => readConfig({ NODE_ENV: 'production' }), /MONGODB_URI/);
});
