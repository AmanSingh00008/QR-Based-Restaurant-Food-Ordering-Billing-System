import test from 'node:test';
import assert from 'node:assert/strict';
import { parseOptions, parseLabels, parsePrepMinutes } from './menu-fields.mjs';
test('menu choices honor the server limits before network submission', () => {
  assert.deepEqual(parseOptions('Large | 20\nRegular | 0'),[{name:'Large',deltaPaise:2000},{name:'Regular',deltaPaise:0}]);
  assert.throws(()=>parseOptions('a'.repeat(81)+' | 0'),/80/);
  assert.throws(()=>parseOptions(Array.from({length:21},(_,index)=>'Option '+index+' | 0').join('\n')),/20/);
  assert.throws(()=>parseOptions('Large | 0\nlarge | 1'),/unique/);
});
test('labels enforce length, quantity and case-insensitive uniqueness', () => {
  assert.deepEqual(parseLabels(' Vegetarian, , Spicy '),['Vegetarian','Spicy']);
  assert.throws(()=>parseLabels('nut,NUT','Allergens'),/Allergens.*unique/);
  assert.throws(()=>parseLabels('x'.repeat(41)),/40/);
  assert.throws(()=>parseLabels(Array.from({length:13},(_,i)=>'tag'+i).join(',')),/12/);
});
test('prep time accepts only whole bounded minutes and optional blank', () => {
  assert.equal(parsePrepMinutes(''),null);
  assert.equal(parsePrepMinutes('1'),1);assert.equal(parsePrepMinutes('180'),180);
  for(const bad of ['0','181','1.2','1e2','-1']) assert.throws(()=>parsePrepMinutes(bad),/whole/);
});
