export function compareRequests(a, b) {
  const time = value => validRequestTime(value)?.getTime() ?? Infinity;
  const left = time(a.createdAt), right = time(b.createdAt);
  return left === right ? 0 : left < right ? -1 : 1;
}

export function validRequestTime(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function matchesRequestTable(request, query) {
  const name = String(request.tableName ?? '').normalize('NFKC').toLowerCase();
  return query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean).every(term => name.includes(term));
}

export function isRequestWaiting(request, minutes, now = Date.now()) {
  if (minutes === "") return true;
  if (!["5","10","20"].includes(minutes)) return false;
  const time = validRequestTime(request.createdAt)?.getTime();
  return Number.isFinite(now) && time !== undefined && now - time >= Number(minutes) * 60_000;
}
