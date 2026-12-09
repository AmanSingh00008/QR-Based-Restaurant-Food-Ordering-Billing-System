export function summaryCsv(report) {
  const count = (value) => Number.isSafeInteger(value) ? value : 0;
  return [
    'metric,value',
    `orders,${count(report.orders)}`,
    `paid_orders,${count(report.paidOrders)}`,
    `net_revenue_paise,${count(report.revenuePaise)}`,
    '',
  ].join('\r\n');
}

export function downloadSummary(report) {
  const url = URL.createObjectURL(new Blob([summaryCsv(report)], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'restaurant-sales-summary.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
