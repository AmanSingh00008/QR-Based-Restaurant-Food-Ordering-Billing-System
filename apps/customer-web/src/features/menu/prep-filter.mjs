export function matchesPrepLimit(item, limit) {
  if (!limit) return true;
  return Number.isInteger(item.prepMinutes) && item.prepMinutes > 0 && item.prepMinutes <= Number(limit);
}
