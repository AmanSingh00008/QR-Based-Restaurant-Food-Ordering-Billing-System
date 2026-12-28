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
  const left = orderTimestamp(a.createdAt), right = orderTimestamp(b.createdAt);
  if (!Number.isFinite(left)) return Number.isFinite(right) ? 1 : 0;
  if (!Number.isFinite(right)) return -1;
  return archived(a.status) ? right - left : left - right;
}

function orderTimestamp(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return NaN;
  const day = value.slice(0, 10);
  const calendar = new Date(day);
  if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0, 10) !== day || Number(value.slice(11, 13)) > 23) return NaN;
  return Date.parse(value);
}

export function orderAgeMinutes(order, now = Date.now()) {
  const time = orderTimestamp(order.createdAt);
  return Number.isFinite(time) && Number.isFinite(now) && time <= now ? Math.floor((now - time) / 60000) : null;
}

export function delayedOrder(order, now = Date.now()) {
  const age = orderAgeMinutes(order, now);
  return !closed.has(order.status) && age !== null && age >= 20;
}

export function orderMatches(order, filter) {
  if (filter === 'all') return true;
  if (filter === 'active') return !closed.has(order.status);
  if (filter === 'delayed') return delayedOrder(order);
  if (filter === 'paid') return order.paymentStatus === 'paid';
  return order.status === filter;
}

export function orderSearchMatches(order, query) {
  const optionName = option => typeof option === 'string' ? option : option?.name;
  const items = Array.isArray(order?.items) ? order.items : [];
  // Kitchen staff can locate tickets by dish, station and selected options.
  // Avoid indexing free-form notes or converting arbitrary objects to text.
  const itemFields = items.filter(item => item && typeof item === 'object').flatMap(item => [
    item?.name, item?.kitchenStation || 'Kitchen', optionName(item?.variant),
    ...(Array.isArray(item?.modifiers) ? item.modifiers.map(optionName) : []),
  ]);
  const text = [order?.tableName, order?.orderNumber, order?.id, ...itemFields]
    .filter(value => typeof value === 'string' || typeof value === 'number')
    .join(' ').normalize('NFKC').toLowerCase();
  return String(query ?? '').normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean).every(word => text.includes(word));
}
