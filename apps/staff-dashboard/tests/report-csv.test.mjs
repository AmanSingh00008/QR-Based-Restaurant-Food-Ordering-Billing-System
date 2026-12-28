import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryCsv } from '../src/features/reports/report-csv.mjs';

test('sales CSV exports raw integer paise and does not include arbitrary cell content', () => {
  const csv = summaryCsv({ orders: 11, paidOrders: '=1+1', revenuePaise: 18500 });
  assert.equal(csv, 'metric,value\r\norders,11\r\npaid_orders,\r\nnet_revenue_paise,18500\r\n');
});

test('computes paid-order share only from consistent integer counts', async () => {
  const { paidShare } = await import('../src/features/reports/metrics.mjs');
  assert.equal(paidShare({ orders: 3, paidOrders: 1 }), 33.3);
  assert.equal(paidShare({ orders: 0, paidOrders: 0 }), null);
  assert.equal(paidShare({ orders: 1, paidOrders: 2 }), null);
  assert.equal(paidShare({ orders: 1, paidOrders: '1' }), null);
});

test("invalid counts remain blank rather than misleading zero, while signed revenue is preserved", () => {
  assert.equal(summaryCsv({ orders: -1, paidOrders: 0, revenuePaise: -120 }), 'metric,value\r\norders,\r\npaid_orders,0\r\nnet_revenue_paise,-120\r\n');
  assert.equal(summaryCsv({ orders: 0, paidOrders: 0, revenuePaise: Infinity }), 'metric,value\r\norders,0\r\npaid_orders,0\r\nnet_revenue_paise,\r\n');
});
