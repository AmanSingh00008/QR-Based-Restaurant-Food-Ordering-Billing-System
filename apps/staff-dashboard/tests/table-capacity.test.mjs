import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesTable } from '../src/features/table-management/table-filter.mjs';
test('minimum seating capacity combines with active and name filters',()=>{
  const table={name:'Patio',active:true,capacity:6};
  assert.equal(matchesTable(table,'patio','active','6'),true);
  assert.equal(matchesTable(table,'patio','active','8'),false);
  assert.equal(matchesTable(table,'patio','disabled','4'),false);
  assert.equal(matchesTable({...table,capacity:null},'','active','2'),false);
  assert.equal(matchesTable({...table,capacity:null},'','active',''),true);
});
