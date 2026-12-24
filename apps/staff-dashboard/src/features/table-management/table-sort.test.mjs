import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as helpers from './table-sort.mjs';
test('natural name order and descending capacity without mutating input', () => { const rows=[{name:'Table 10',capacity:8},{name:'Table 2',capacity:4},{name:'Table 3',capacity:8}]; assert.deepEqual(helpers.sortTables(rows,'name').map(x=>x.name), ['Table 2','Table 3','Table 10']); assert.deepEqual(helpers.sortTables(rows,'capacity').map(x=>x.name), ['Table 3','Table 10','Table 2']); assert.equal(rows[0].name,'Table 10'); });
