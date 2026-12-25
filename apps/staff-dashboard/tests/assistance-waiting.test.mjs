import test from "node:test";
import assert from "node:assert/strict";
import { isRequestWaiting } from "../src/features/assistance/queue.mjs";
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
