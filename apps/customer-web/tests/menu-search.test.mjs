import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesDish } from '../src/features/menu/search.mjs';

test('matches words across name and tags in any order', () => {
  const item = { name: 'Chilli Paneer', category: 'Starters', tags: ['Vegetarian'] };
  assert.ok(matchesDish(item, '  VEGETARIAN   paneer  '));
  assert.ok(matchesDish(item, ''));
  assert.ok(!matchesDish(item, 'paneer steamed'));
});
