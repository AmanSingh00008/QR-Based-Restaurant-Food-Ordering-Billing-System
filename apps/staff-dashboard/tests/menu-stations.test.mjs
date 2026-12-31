import assert from 'node:assert/strict';
import { test } from 'node:test';
import { matchesMenu, menuStation, menuStations } from '../src/features/menu-management/menu-filter.mjs';

const dishes = [
  {name:'Tea', category:'Drinks', kitchenStation:'Bar', available:true},
  {name:'Coffee', category:'Drinks', kitchenStation:'Bar', available:false},
  {name:'Samosa', category:'Snacks', kitchenStation:'Fryer', available:true},
  {name:'Rice', category:'Main', kitchenStation:'Kitchen', available:true},
  {name:'Soup', category:'Main', available:true},
];
const matches = (query, availability, station) => dishes.filter(item => matchesMenu(item, query, availability, station)).map(item => item.name);
test('offers deduplicated alphabetically sorted kitchen station choices', () => {
  assert.deepEqual(menuStations(dishes), ['Bar','Fryer','Kitchen']);
  assert.deepEqual(menuStations([]), []);
  assert.equal(menuStation({kitchenStation:''}), 'Kitchen');
});
test('combines station selection with search and availability', () => {
  assert.deepEqual(matches('drinks','available','Bar'), ['Tea']);
  assert.deepEqual(matches('drinks','sold-out','Bar'), ['Coffee']);
  assert.deepEqual(matches('snacks','available','Bar'), []);
  assert.deepEqual(matches('','sold-out','Fryer'), []);
});
test('treats missing station as Kitchen and makes it searchable', () => {
  assert.deepEqual(matches('kitchen','','Kitchen'), ['Rice','Soup']);
  assert.deepEqual(matches('kitchen','',''), ['Rice','Soup']);
});
test('empty station preserves normal menu search and availability filtering', () => {
  assert.deepEqual(matches('','available',''), ['Tea','Samosa','Rice','Soup']);
  assert.deepEqual(matches('','',undefined), dishes.map(item => item.name));
  assert.deepEqual(matches('tea','','Kitchen'), []);
});
