import test from "node:test";
import assert from "node:assert/strict";
import { isRequestWaiting, requestWaitMinutes, validRequestTime } from "../src/features/assistance/queue.mjs";
const now = Date.parse("2026-12-25T08:00:00Z");
test("includes wait-duration boundary and rejects fresh/future requests",()=>{
 assert.equal(isRequestWaiting({createdAt:"2026-12-25T07:50:00Z"},"10",now),true);
 assert.equal(isRequestWaiting({createdAt:"2026-12-25T07:50:01Z"},"10",now),false);
 assert.equal(isRequestWaiting({createdAt:"2026-12-25T08:01:00Z"},"5",now),false);
});
test("unknown date does not masquerade as a long wait",()=>{
 assert.equal(isRequestWaiting({createdAt:"bad"},"5",now),false);
 assert.equal(isRequestWaiting({},"",now),true);
 assert.equal(isRequestWaiting({createdAt:"2026-12-25T07:00:00Z"},"bad",now),false);
});

test("rejects impossible calendar dates and ambiguous local-time input", () => {
  for (const createdAt of ["2026-02-30T07:00:00Z","2026-12-25T07:00:00","2026-12-25","2026-12-25T07:00:00+25:00","2026-12-24T24:00:00Z"]) {
    assert.equal(validRequestTime(createdAt),null);
    assert.equal(requestWaitMinutes({createdAt},now),null);
    assert.equal(isRequestWaiting({createdAt},"5",now),false);
  }
});
test("wait age uses elapsed whole minutes across explicit offsets",()=>{
  assert.equal(requestWaitMinutes({createdAt:"2026-12-25T13:20:00+05:30"},now),10);
  assert.equal(requestWaitMinutes({createdAt:"2026-12-25T07:59:59Z"},now),0);
  assert.equal(requestWaitMinutes({createdAt:"2026-12-25T08:00:01Z"},now),null);
  assert.equal(requestWaitMinutes({createdAt:"2026-12-25T07:59:59Z"},NaN),null);
});
