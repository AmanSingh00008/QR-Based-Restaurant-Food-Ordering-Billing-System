import test from 'node:test';
import assert from 'node:assert/strict';
import { createCustomerApi } from './customer-api.mjs';
const table = { id: 't1', name: 'Table 1' };
const item = { id: 'm1', name: 'Tea', available: true, pricePaise: 5000, category: 'Drinks',
  variants: [{ name: 'Large', deltaPaise: 1000 }], modifiers: [], tags: ['vegan'], allergens: [], description: '', prepMinutes: null };
const menu = (body) => createCustomerApi({baseUrl:'https://example.invalid', request: async () => ({ok:true,status:200,json:async()=>body})}).menu('fake');
test('menu sends real response shape to React and permits an empty menu', async () => {
  assert.deepEqual(await menu({table,items:[item]}), {table,items:[item]});
  assert.deepEqual(await menu({table,items:[]}), {table,items:[]});
});
test('malformed successful responses reject instead of leaving loading or crashing', async () => {
  for (const payload of [{}, {table,items:null}, {table,items:'bad'}, {table:null,items:[]}, {table,items:[null]},
    {table,items:[{...item,tags:'vegan'}]}, {table,items:[{...item,variants:[null]}]}, {table,items:[{...item,available:'false'}]},
    {table,items:[{...item,pricePaise:'5000'}]}, {table,items:[item,item]}]) {
    await assert.rejects(menu(payload), /Unexpected restaurant menu response/);
  }
});
test('optional fields safely omitted remain compatible with older menu entries', async () => {
  const minimal = { id:'m2',name:'Water',pricePaise:0,available:false };
  assert.deepEqual(await menu({table,items:[minimal]}), {table,items:[minimal]});
});

test('duplicate option and dietary names reject before rendering duplicate keys', async () => {
  for (const fields of [
    { variants: [{name:'Large',deltaPaise:0},{name:' large ',deltaPaise:100}] },
    { modifiers: [{name:'Milk',deltaPaise:0},{name:'Milk',deltaPaise:100}] },
    { tags: ['Vegan','vegan'] }, { allergens:['Nuts','nuts'] },
  ]) await assert.rejects(menu({table,items:[{...item,...fields}]}), /Unexpected restaurant menu response/);
});
test('menu response rejects impossible amounts, oversized choice lists and invalid prep estimates', async () => {
  for (const fields of [
    { pricePaise: 100_000_001 }, { variants: [{name:'Large',deltaPaise:-1}] },
    { modifiers: [{name:'Milk',deltaPaise:100_000_001}] },
    { modifiers: Array.from({length:21},(_,i)=>({name:'Extra '+i,deltaPaise:0})) },
    { prepMinutes:0 }, { prepMinutes:181 }, { prepMinutes:2.5 },
  ]) await assert.rejects(menu({table,items:[{...item,...fields}]}), /Unexpected restaurant menu response/);
});
