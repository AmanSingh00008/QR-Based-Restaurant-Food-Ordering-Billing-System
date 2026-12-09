import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryCsv } from '../src/features/reports/report-csv.mjs';

test('sales CSV exports raw integer paise and does not include arbitrary cell content', () => {
  const csv = summaryCsv({ orders: 11, paidOrders: '=1+1', revenuePaise: 18500 });
  assert.equal(csv, 'metric,value\r\norders,11\r\npaid_orders,0\r\nnet_revenue_paise,18500\r\n');
});
