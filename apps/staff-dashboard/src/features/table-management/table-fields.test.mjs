import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTableFields } from './table-fields.mjs';
test('table fields trim the name and accept capacity limits', () => {
  assert.deepEqual(parseTableFields(' Patio 3 ', '1'), { name: 'Patio 3', capacity: 1 });
  assert.deepEqual(parseTableFields('x'.repeat(80), '99'), { name: 'x'.repeat(80), capacity: 99 });
});
test('empty and oversized names produce visible validation errors', () => {
  for (const name of ['', '  ', null, 'x'.repeat(81)]) assert.throws(() => parseTableFields(name, '4'), /name/);
});
test('blank, scientific, fractional and out-of-range capacity are rejected', () => {
  for (const capacity of ['', '0', '100', '4.2', '1e1', 'NaN', null]) assert.throws(() => parseTableFields('Table', capacity), /Seats/);
});
