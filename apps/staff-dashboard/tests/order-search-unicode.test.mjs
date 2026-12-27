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


test("finds tickets using station, variant and modifier labels without indexing notes",()=>{
 const ticket = {tableName:"Table ５",items:[{name:"Noodles",kitchenStation:"Wok",variant:{name:"Large"},modifiers:["Extra tofu",{name:"Chilli"}],note:"secret note"}]};
 assert.equal(orderSearchMatches(ticket,"wok LARGE 5 tofu chilli"),true);
 assert.equal(orderSearchMatches(ticket,"secret"),false);
 assert.equal(orderSearchMatches({items:[{name:"Rice",variant:"Regular"}]},"kitchen regular"),true);
});
test("handles incomplete response items without matching object sentinel strings",()=>{
 assert.equal(orderSearchMatches({items:[null,{name:"Soup",modifiers:[null,{}]}]},"soup"),true);
 assert.equal(orderSearchMatches({items:[{name:"Soup",modifiers:[{}]}]},"object"),false);
 assert.equal(orderSearchMatches({items:{}}, "soup"),false);
 assert.equal(orderSearchMatches(null, ""),true);
 assert.equal(orderSearchMatches({items:[null]}, "kitchen"),false);
});
