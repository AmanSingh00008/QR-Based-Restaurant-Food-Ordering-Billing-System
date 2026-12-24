import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as helpers from './menu-filter.mjs';
test('finds accented names across fields and filters availability', () => { const dish={name:'Café',category:'Beverage',available:false}; assert.equal(helpers.matchesMenu(dish,'cafe beverage','sold-out'),true); assert.equal(helpers.matchesMenu(dish,'cafe','available'),false); assert.equal(helpers.matchesMenu(dish,'unknown',''),false); });
