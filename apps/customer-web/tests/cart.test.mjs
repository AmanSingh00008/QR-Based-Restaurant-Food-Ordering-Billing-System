import test from 'node:test';
import assert from 'node:assert/strict';
import { addLine, changeQuantity, lineKey, orderItems, summarizeCart } from '../src/features/cart/cart.mjs';

const item = {
  id: 'biryani', name: 'Veg Biryani', pricePaise: 18900, available: true,
  variants: [{ name: 'Large', deltaPaise: 4500 }],
  modifiers: [{ name: 'Raita', deltaPaise: 2500 }, { name: 'Extra onions', deltaPaise: 1000 }],
};

test('groups identical customizations independently of selection order', () => {
  const first = addLine([], item, { variant: 'Large', modifiers: ['Raita', 'Extra onions'] });
  const second = addLine(first, item, { variant: 'Large', modifiers: ['Extra onions', 'Raita'] });
  assert.equal(first[0].quantity, 1);
  assert.equal(second.length, 1);
  assert.equal(second[0].quantity, 2);
  assert.equal(second[0].unitPricePaise, 26900);
});

test('keeps distinct customizations separate and removes a line at zero', () => {
  const standard = addLine([], item);
  const mixed = addLine(standard, item, { note: ' less spicy ' });
  assert.equal(mixed.length, 2);
  assert.equal(mixed[1].note, 'less spicy');
  assert.deepEqual(changeQuantity(mixed, lineKey(item), -1), [mixed[1]]);
});

test('handles sold-out dishes and caps quantity at 20 per line', () => {
  assert.deepEqual(addLine([], { ...item, available: false }), []);
  let large = [];
  for (let index = 0; index < 25; index++) large = addLine(large, item);
  assert.equal(large[0].quantity, 20);
});

test('totals use integer paise including customizations', () => {
  const cart = addLine(addLine([], item), item, { variant: 'Large', modifiers: ['Raita'] });
  const summary = summarizeCart(cart);
  assert.equal(summary.itemCount, 2);
  assert.deepEqual(summary.lines.map((line) => line.lineTotalPaise), [18900, 25900]);
  assert.equal(summary.subtotalPaise, 44800);
});

test('checkout sends options but not browser-calculated prices', () => {
  const cart = addLine([], item, { variant: 'Large', modifiers: ['Raita'], note: '   Mild   ' });
  assert.deepEqual(orderItems(cart), [{
    itemId: 'biryani', quantity: 1, variant: 'Large', modifiers: ['Raita'], note: 'Mild',
  }]);
});

test('returns zero subtotal when the cart is empty', () => {
  assert.deepEqual(summarizeCart([]), { lines: [], itemCount: 0, subtotalPaise: 0 });
});
