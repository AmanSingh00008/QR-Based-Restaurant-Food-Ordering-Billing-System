import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesDish } from '../src/features/menu/search.mjs';

test('matches words across name and tags in any order', () => {
  const item = { name: 'Chilli Paneer', category: 'Starters', tags: ['Vegetarian'] };
  assert.ok(matchesDish(item, '  VEGETARIAN   paneer  '));
  assert.ok(matchesDish(item, ''));
  assert.ok(!matchesDish(item, 'paneer steamed'));
});

test('sorts by base price without mutating the original menu', async () => {
  const { sortDishes } = await import('../src/features/menu/search.mjs');
  const items = [{ name: 'Tea', pricePaise: 2000 }, { name: 'Coffee', pricePaise: 5000 }];
  assert.deepEqual(sortDishes(items, 'price-high').map(dish => dish.name), ['Coffee', 'Tea']);
  assert.deepEqual(sortDishes(items, 'price-low').map(dish => dish.name), ['Tea', 'Coffee']);
  assert.deepEqual(sortDishes(items, 'name').map(dish => dish.name), ['Coffee', 'Tea']);
  assert.equal(items[0].name, 'Tea');
});

test('search handles Unicode equivalent menu text without searching non-text fields', () => {
  assert.ok(matchesDish({name:'Café',tags:['Vegan']}, 'CAFE\u0301 ＶＥＧＡＮ'));
  assert.ok(!matchesDish({name:'Tea',tags:[123]}, '123'));
  assert.ok(!matchesDish({name:'Tea',tags:'Vegan'}, 'vegan'));
});

test('keeps unusable prices at the end in either price order', async () => {
  const {sortDishes} = await import('../src/features/menu/search.mjs');
  const dishes = [{name:'missing'}, {name:'Tea',pricePaise:0}, {name:'bad',pricePaise:-1}, {name:'Coffee', pricePaise:1000}];
  assert.deepEqual(sortDishes(dishes,'price-low').map(x=>x.name), ['Tea','Coffee','missing','bad']);
  assert.deepEqual(sortDishes(dishes,'price-high').map(x=>x.name), ['Coffee','Tea','missing','bad']);
  assert.equal(dishes[0].name,'missing');
});

test('searches genuine variant and modifier names across other dish fields', () => {
  const dish = { name: 'Masala Dosa', tags: ['Vegetarian'], variants: [{name:'Family size', deltaPaise:10000}],
    modifiers:[{name:'Extra chutney',deltaPaise:500}] };
  assert.ok(matchesDish(dish, 'chutney dosa family'));
  assert.ok(matchesDish(dish, 'VEGETARIAN extra'));
  assert.ok(!matchesDish(dish, '10000'));
  assert.ok(!matchesDish(dish, 'cheese'));
});
test('ignores malformed customization options rather than inventing searchable values', () => {
  assert.ok(!matchesDish({name:'Tea', variants:[null, {name:123}], modifiers:'Ginger'}, '123'));
  assert.ok(!matchesDish({name:'Tea', variants:[null], modifiers:'Ginger'}, 'ginger'));
  assert.ok(matchesDish({name:'Tea', variants:[null]}, 'tea'));
});
