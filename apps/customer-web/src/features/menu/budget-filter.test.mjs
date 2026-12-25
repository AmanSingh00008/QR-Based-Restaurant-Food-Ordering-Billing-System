import test from "node:test";
import assert from "node:assert/strict";
import { matchesMenuBudget } from "./budget-filter.mjs";
test("limits by exact paise inclusive of boundary, before customizations",()=>{
  assert.equal(matchesMenuBudget({pricePaise:20000,modifiers:[{deltaPaise:1000}]},"20000"),true);
  assert.equal(matchesMenuBudget({pricePaise:20001},"20000"),false);
  assert.equal(matchesMenuBudget({pricePaise:0},"10000"),true);
});
test("rejects malformed prices and caps only when budget is active",()=>{
  for(const pricePaise of [-1,NaN,Infinity,"100",0.5,undefined]) assert.equal(matchesMenuBudget({pricePaise},"10000"),false);
  for(const cap of ["-1","1e5","1.5"," 10000","999999999999999999999"]) assert.equal(matchesMenuBudget({pricePaise:100},cap),false);
  assert.equal(matchesMenuBudget({},""),true);
});
