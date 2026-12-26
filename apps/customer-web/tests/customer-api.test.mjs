import test from 'node:test';
import assert from 'node:assert/strict';
import { createCustomerApi, ApiError } from '../src/services/customer-api.mjs';

test('encodes QR token and order ID without double /api', async () => {
  const calls = [];
  const client = createCustomerApi({
    baseUrl: 'https://restaurant.test/api/',
    request: async (url) => {
      calls.push(url);
      return Response.json(url.endsWith('/menu') ? { table: { id: 'table-1', name: 'Table 1' }, items: [] } : {});
    },
  });
  await client.menu('token/one');
  await client.order('token/one', 'id?two');
  await client.bill('token/one', 'id?two');
  assert.deepEqual(calls, [
    'https://restaurant.test/api/public/tables/token%2Fone/menu',
    'https://restaurant.test/api/public/tables/token%2Fone/orders/id%3Ftwo',
    'https://restaurant.test/api/public/tables/token%2Fone/orders/id%3Ftwo/bill',
  ]);
});

test('uses supplied idempotency key and sends only the item payload', async () => {
  const client = createCustomerApi({ request: async (url, options) => {
    assert.equal(options.method, 'POST');
    assert.equal(options.headers['Idempotency-Key'], 'unique-key');
    assert.deepEqual(JSON.parse(options.body), { items: [{ itemId: 'meal', quantity: 2 }] });
    return Response.json({ order: { id: 'placed' } }, { status: 201 });
  } });
  assert.deepEqual(await client.placeOrder('table', [{ itemId: 'meal', quantity: 2 }], 'unique-key'), { order: { id: 'placed' } });
});

test('reports a meaningful API error', async () => {
  const client = createCustomerApi({ request: async () => Response.json({ message: 'Dish sold out' }, { status: 409 }) });
  await assert.rejects(client.menu('table'), (err) => err instanceof ApiError && err.status === 409 && err.message === 'Dish sold out');
});

test('requests table assistance without asking for a login', async () => {
  const client = createCustomerApi({ baseUrl: 'https://restaurant.test', request: async (url, options) => {
    assert.equal(url, 'https://restaurant.test/api/public/tables/table/assistance');
    assert.equal(options.method, 'POST');
    assert.equal(options.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(options.body), { reason: 'bill' });
    return Response.json({ request: { id: 'request-one' } }, { status: 201 });
  } });
  assert.equal((await client.requestAssistance('table', 'bill')).request.id, 'request-one');
});
