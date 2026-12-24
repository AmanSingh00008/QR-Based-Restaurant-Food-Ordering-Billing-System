import test from 'node:test';
import assert from 'node:assert/strict';
import { sortDishes } from '../src/features/menu/search.mjs';
test('sorts accurate preparation estimates ahead of unknown values without mutations', () => {
  const items = [{ id:'a', prepMinutes:0 },{id:'b',prepMinutes:20},{id:'c',prepMinutes:5},{id:'d',prepMinutes:'2'},{id:'e',prepMinutes:5}];
  assert.deepEqual(sortDishes(items,'prep-fastest').map(x=>x.id),['c','e','b','a','d']);
  assert.equal(items[0].id,'a');
});
