export function paidShare(report) {
  const { orders, paidOrders } = report;
  if (!Number.isSafeInteger(orders) || !Number.isSafeInteger(paidOrders) || orders <= 0 || paidOrders < 0 || paidOrders > orders) return null;
  return Math.round((paidOrders / orders) * 1000) / 10;
}
