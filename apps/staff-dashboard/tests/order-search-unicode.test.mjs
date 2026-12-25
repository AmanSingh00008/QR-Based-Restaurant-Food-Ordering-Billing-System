import test from "node:test";
import assert from "node:assert/strict";
import { orderSearchMatches } from "../src/features/orders/order-actions.mjs";
const order = {tableName:"Table １２",orderNumber:"AB-13",items:[{name:"Cafe\u0301 Paneer"}]};
test("normalizes composed accents and fullwidth numbers across terms",()=>{
 assert.equal(orderSearchMatches(order,"CAFÉ 12"),true);
 assert.equal(orderSearchMatches(order,"ab-13 paneer"),true);
 assert.equal(orderSearchMatches(order,"table 31"),false);
 assert.equal(orderSearchMatches({},null),true);
});
