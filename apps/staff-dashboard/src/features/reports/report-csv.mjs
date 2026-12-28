import { reportCount, reportRevenue } from "./metrics.mjs";

export function summaryCsv(report) {
  return [
    'metric,value',
    `orders,${reportCount(report.orders) ?? ""}`,
    `paid_orders,${reportCount(report.paidOrders) ?? ""}`,
    `net_revenue_paise,${reportRevenue(report.revenuePaise) ?? ""}`,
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
