const assert = require('node:assert/strict');
const test = require('node:test');
const { calculateOrder, normalizeOrderItems } = require('../../src/utils/pricing');

const itemId = '67c053da28cd1ae57cc841c9';
const menu = [{
  _id: itemId,
  name: 'Vegetable biryani',
  kitchenStation: 'Hot kitchen',
  available: true,
  pricePaise: 15_050,
  variants: [{ name: 'Large', deltaPaise: 3_000 }],
  modifiers: [{ name: 'Raita', deltaPaise: 500 }, { name: 'Extra vegetables', deltaPaise: 1_000 }],
}];
const parse = (line = {}) => normalizeOrderItems([{ itemId, quantity: 1, ...line }]);

test('uses catalog prices and snapshots selected variant, modifiers, and notes', () => {
  const lines = parse({ quantity: 2, variant: ' Large ', modifiers: ['Raita'], note: ' mild ', unitPricePaise: 1 });
  const result = calculateOrder(lines, menu, 500);
  assert.deepEqual(result, {
    items: [{
      itemId, name: 'Vegetable biryani', kitchenStation: 'Hot kitchen', quantity: 2, basePricePaise: 15050, unitPricePaise: 18550,
      lineTotalPaise: 37100, variant: { name: 'Large', deltaPaise: 3000 },
      modifiers: [{ name: 'Raita', deltaPaise: 500 }], note: 'mild',
    }],
    subtotalPaise: 37100, discountPaise: 0, discountBps: 0, serviceChargePaise: 0, serviceBps: 0,
    taxPaise: 1855, taxBps: 500, totalPaise: 38955,
  });
  const modifiedMenu = [{ ...menu[0], pricePaise: 20_000 }];
  assert.equal(calculateOrder(lines, modifiedMenu).subtotalPaise, 47000);
  assert.equal(result.items[0].unitPricePaise, 18550);
});

test('normalizes modifier ordering for stable retry fingerprints', () => {
  assert.deepEqual(
    parse({ modifiers: ['Raita', 'Extra vegetables'] }),
    parse({ modifiers: ['Extra vegetables', 'Raita'] }),
  );
});

test('rejects empty carts, invalid item IDs, zero, fractional and oversized quantities', () => {
  for (const cart of [null, [], [{ itemId: {}, quantity: 1 }], [{ itemId, quantity: 0 }],
    [{ itemId, quantity: 1.5 }], [{ itemId, quantity: 21 }]]) {
    assert.throws(() => normalizeOrderItems(cart), { status: 400 });
  }
});

test('rejects duplicate modifiers, undefined menu choices, and unavailable items', () => {
  assert.throws(() => parse({ modifiers: ['Raita', 'Raita '] }), { status: 400 });
  assert.throws(() => calculateOrder(parse({ variant: 'Giant' }), menu), { status: 400 });
  assert.throws(() => calculateOrder(parse({ modifiers: ['Spicy'] }), menu), { status: 400 });
  assert.throws(() => calculateOrder(parse(), []), { status: 409 });
  assert.throws(() => calculateOrder(parse(), [{ ...menu[0], available: false }]), { status: 409 });
});

test('rounds half a paise up and rejects corrupt catalog values', () => {
  assert.equal(calculateOrder(parse(), menu, 100).taxPaise, 151);
  assert.throws(() => calculateOrder(parse(), [{ ...menu[0], pricePaise: 10.5 }]), { status: 500 });
  assert.throws(() => calculateOrder(parse(), menu, -1), { status: 500 });
});

test('prices discounts before service charge and taxes', () => {
  const result = calculateOrder(parse(), menu, { discountBps: 1000, serviceBps: 1000, taxBps: 500 });
  assert.equal(result.subtotalPaise, 15050);
  assert.equal(result.discountPaise, 1505);
  assert.equal(result.serviceChargePaise, 1355);
  assert.equal(result.taxPaise, 745);
  assert.equal(result.totalPaise, 15645);
});
