import test from 'node:test';
import assert from 'node:assert/strict';
import { loadResourceValue, resourceErrorMessage } from './resource-value.mjs';

test('resource loader passes the exact path and abort signal', async () => {
  const signal = new AbortController().signal;const orders = [{ id:'example' }];
  const result = await loadResourceValue(async (path, options) => {
    assert.equal(path,'/orders');assert.equal(options.signal,signal);
    return { orders };
  },'/orders','orders',signal);
  assert.equal(result,orders);
});
test('rejects missing and wrong resource shapes instead of clearing or falsely refreshing', async () => {
  for (const value of [null,{}, {orders:{}}, {orders:null}]) {
    await assert.rejects(loadResourceValue(async()=>value,'/orders','orders'),/response/);
  }
  await assert.rejects(loadResourceValue(async()=>({report:[]}),'/reports','report'),/unexpected/);
  assert.deepEqual(await loadResourceValue(async()=>({report:{orders:0}}),'/reports','report'),{orders:0});
  assert.deepEqual(await loadResourceValue(async()=>({items:[]}),'/menu','items'),[]);
  assert.deepEqual(await loadResourceValue(async()=>({users:[]}),'/users','users'),[]);
});
test('network rejection propagates, while non-Error values receive honest fallback text', async () => {
  const cause=new Error('Offline');
  await assert.rejects(loadResourceValue(async()=>{throw cause},'/tables','tables'),err=>err===cause);
  assert.equal(resourceErrorMessage(cause),'Offline');
  assert.match(resourceErrorMessage('Offline'),/Could not refresh/);
  assert.match(resourceErrorMessage(null),/Could not refresh/);
});

test('rejects malformed or duplicate collection records before replacing the last valid dashboard snapshot', async () => {
  const load = (key, value) => loadResourceValue(async () => ({ [key]: value }), '/example', key);
  for (const key of ['items', 'tables', 'orders', 'requests', 'users']) {
    for (const bad of [null, 0, [], {}, { id: ' ' }]) {
      await assert.rejects(load(key, [bad]), /unexpected response/);
    }
    await assert.rejects(load(key, [{ id: 'same' }, { id: 'same' }]), /unexpected response/);
  }
  await assert.rejects(load('items', [{ id: 'dish', tags: 'spicy' }]), /unexpected response/);
  await assert.rejects(load('items', [{ id: 'dish', variants: [null] }]), /unexpected response/);
  await assert.rejects(load('orders', [{ id: 'order', items: [null] }]), /unexpected response/);
  await assert.rejects(load('orders', [{ id: 'order', items: [{ modifiers: [null] }] }]), /unexpected response/);
  await assert.rejects(load('requests', [{ id: 'req', tableName: 'T1', reason: 'unknown', status: 'pending' }]), /unexpected response/);
  const request = { id: 'req', tableName: 'T1', reason: 'bill', status: 'pending', createdAt: 'bad' };
  assert.deepEqual(await load('requests', [request]), [request]);
  const order = { id: 'order', items: [{ variant: { name: 'Large' }, modifiers: ['Raita', { name: 'Onions' }] }] };
  assert.deepEqual(await load('orders', [order]), [order]);
  const dish = { id: 'dish', tags: ['spicy'], allergens: [], variants: [{ name: 'Large' }], modifiers: [] };
  assert.deepEqual(await load('items', [dish]), [dish]);
});
