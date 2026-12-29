import test from 'node:test';
import assert from 'node:assert/strict';
import { confirmedResolution, unresolvedRequests, pruneConfirmedResolutions } from '../src/features/assistance/queue.mjs';

test('only the exact resolved request response permits optimistic removal', () => {
  for (const value of [null, {}, {request:{id:'other',status:'resolved'}}, {request:{id:'r1',status:'pending'}}]) {
    assert.equal(confirmedResolution(value,'r1'),false);
  }
  assert.equal(confirmedResolution({request:{id:'r1',status:'resolved'}},'r1'),true);
  assert.equal(confirmedResolution({request:{id:'',status:'resolved'}},''),false);
});
test('confirmed resolution hides the stale row without hiding unrelated requests', () => {
  const pending = [{id:'r1',status:'pending'},{id:'r2',status:'pending'},{id:'r3',status:'resolved'}];
  const confirmed = new Set(['r1']);
  assert.deepEqual(unresolvedRequests(pending,confirmed),[pending[1]]);
  assert.equal(pruneConfirmedResolutions(confirmed,pending),confirmed);
  const refreshed = [{id:'r2',status:'pending'}];
  assert.equal(pruneConfirmedResolutions(confirmed,refreshed).size,0);
  assert.deepEqual(unresolvedRequests(refreshed,confirmed),refreshed);
  assert.equal(pending.length,3);
});
