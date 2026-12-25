const next = {
  placed: ['accepted', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'cancelled'],
  ready: ['served', 'cancelled'],
  served: [],
  cancelled: [],
  completed: [],
};

const permissions = {
  admin: ['accepted', 'preparing', 'ready', 'served', 'cancelled'],
  cashier: [],
  kitchen: ['accepted', 'preparing', 'ready', 'served', 'cancelled'],
};

export const orderStatuses = Object.keys(next);
const closed = new Set(['served', 'cancelled', 'completed']);

export function orderActions(order, role) {
  if (order.paymentStatus === 'paid') return [];
  return (next[order.status] ?? []).filter((status) =>
    permissions[role]?.includes(status)
  );
}

export const actionLabels = {
  accepted: 'Accept order', preparing: 'Start preparing', ready: 'Mark ready',
  served: 'Mark served', cancelled: 'Cancel order',
};

export function compareOrders(a, b) {
  const archived = (status) => closed.has(status) ? 1 : 0;
  const priority = archived(a.status) - archived(b.status);
  if (priority !== 0) return priority;
  const left = Date.parse(a.createdAt), right = Date.parse(b.createdAt);
  if (!Number.isFinite(left)) return Number.isFinite(right) ? 1 : 0;
  if (!Number.isFinite(right)) return -1;
  return archived(a.status) ? right - left : left - right;
}

export function delayedOrder(order, now = Date.now()) {
  return !closed.has(order.status) && now - Date.parse(order.createdAt) >= 20 * 60 * 1000;
}

export function orderMatches(order, filter) {
  if (filter === 'all') return true;
  if (filter === 'active') return !closed.has(order.status);
  if (filter === 'delayed') return delayedOrder(order);
  if (filter === 'paid') return order.paymentStatus === 'paid';
  return order.status === filter;
}

export function orderSearchMatches(order, query) {
  const text = [order.tableName, order.orderNumber, order.id, ...(order.items ?? []).map(item => item.name)]
    .filter(value => value != null).join(' ').normalize('NFKC').toLowerCase();
  return String(query ?? '').normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean).every(word => text.includes(word));
}
