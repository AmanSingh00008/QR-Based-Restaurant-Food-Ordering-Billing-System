import test from 'node:test';
import assert from 'node:assert/strict';
import { readOrderLocation, orderLocation } from '../src/features/order-tracking/order-location.mjs';

test('parses table QR and tracked order', () => {
  assert.deepEqual(readOrderLocation('?table=qr-token&order=ord-123'), { tableToken: 'qr-token', orderId: 'ord-123' });
  assert.deepEqual(readOrderLocation(''), { tableToken: '', orderId: '' });
});

test('keeps table token when tracking order and when going back', () => {
  const url = orderLocation('https://restaurant.test/?table=qr-token', 'id-2');
  assert.equal(url.href, 'https://restaurant.test/?table=qr-token&order=id-2');
  assert.equal(orderLocation(url.href, '').href, 'https://restaurant.test/?table=qr-token');
});

test('accepts PRD path-based QR links and ignores malformed encoding', () => {
  assert.deepEqual(readOrderLocation('?order=one', '/order/qr%2Dtoken'), { tableToken: 'qr-token', orderId: 'one' });
  assert.equal(readOrderLocation('', '/order/%ZZ').tableToken, '');
});
