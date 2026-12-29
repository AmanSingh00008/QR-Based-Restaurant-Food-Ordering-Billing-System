export function compareRequests(a, b) {
  const time = value => validRequestTime(value)?.getTime() ?? Infinity;
  const left = time(a.createdAt), right = time(b.createdAt);
  return left === right ? 0 : left < right ? -1 : 1;
}

export function validRequestTime(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const day = value.slice(0, 10);
  const calendar = new Date(day);
  if (!Number.isFinite(calendar.getTime()) || calendar.toISOString().slice(0, 10) !== day) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date : null;
}

export function matchesRequestTable(request, query) {
  const name = String(request.tableName ?? '').normalize('NFKC').toLowerCase();
  return query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean).every(term => name.includes(term));
}

export function requestWaitMinutes(request, now = Date.now()) {
  const time = validRequestTime(request?.createdAt)?.getTime();
  return Number.isFinite(now) && time !== undefined && time <= now
    ? Math.floor((now - time) / 60_000) : null;
}
export function isRequestWaiting(request, minutes, now = Date.now()) {
  if (minutes === "") return true;
  if (!["5","10","20"].includes(minutes)) return false;
  const elapsed = requestWaitMinutes(request, now);
  return elapsed !== null && elapsed >= Number(minutes);
}

// The resolve endpoint returns the changed record. Only hide an exact, verified success.
export function confirmedResolution(response, id) {
  return typeof id === 'string' && Boolean(id) &&
    response?.request?.id === id && response.request.status === 'resolved';
}
export function unresolvedRequests(requests, confirmedIds) {
  return requests.filter(row => row.status === 'pending' && !confirmedIds.has(row.id));
}
export function pruneConfirmedResolutions(confirmedIds, requests) {
  const remaining = new Set(requests.filter(row => row.status === 'pending').map(row => row.id));
  const next = new Set([...confirmedIds].filter(id => remaining.has(id)));
  return next.size === confirmedIds.size ? confirmedIds : next;
}
