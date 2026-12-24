import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesRequestTable } from '../src/features/assistance/queue.mjs';
test('matches table names across words and Unicode forms',()=>{
  assert.equal(matchesRequestTable({tableName:'Patio １２'}, '12 patio'),true);
  assert.equal(matchesRequestTable({tableName:'Patio 12'}, '13'),false);
  assert.equal(matchesRequestTable({}, ''),true);
});
