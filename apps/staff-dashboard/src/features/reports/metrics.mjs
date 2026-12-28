export const reportCount = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
export const reportRevenue = value => Number.isSafeInteger(value) ? value : null;

export function paidShare(report) {
  const { orders, paidOrders } = report;
  if (reportCount(orders) === null || reportCount(paidOrders) === null || orders === 0 || paidOrders > orders) return null;
  return Math.round((paidOrders / orders) * 1000) / 10;
}
