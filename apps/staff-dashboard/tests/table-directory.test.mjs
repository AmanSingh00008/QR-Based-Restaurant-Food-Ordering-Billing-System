import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesTable } from '../src/features/table-management/table-filter.mjs';
const table = { name: 'Terrace Café １２', capacity: 5, active: true };
test('combines out-of-order Unicode-equivalent table name terms', () => {
  assert.equal(matchesTable(table, '12 CAFE\u0301', 'active', '5'), true);
  assert.equal(matchesTable(table, 'terrace 12 indoor', '', ''), false);
});
test('uses exact positive capacity and does not accept malformed filters', () => {
  assert.equal(matchesTable(table, '', 'active', '3'), true);
  assert.equal(matchesTable(table, '', '', '6'), false);
  for (const threshold of ['0', '-1', '1.5', 'Infinity', '3e0', '100']) assert.equal(matchesTable(table, '', '', threshold), false);
  assert.equal(matchesTable({ ...table, capacity: 200 }, '', '', '3'), false);
});
test('combines availability precisely without accepting unsupported filters', () => {
  assert.equal(matchesTable(table, '', 'disabled', ''), false);
  assert.equal(matchesTable({ ...table, active: false }, '', 'disabled', ''), true);
  assert.equal(matchesTable({ ...table, active: false }, '', 'unexpected', ''), false);
  assert.equal(matchesTable({ name: 12 }, '12', '', ''), false);
});
