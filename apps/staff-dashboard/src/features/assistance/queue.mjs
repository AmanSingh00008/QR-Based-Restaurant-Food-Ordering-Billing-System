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
