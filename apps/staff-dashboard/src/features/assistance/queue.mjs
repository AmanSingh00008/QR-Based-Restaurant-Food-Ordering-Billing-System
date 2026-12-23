export function compareRequests(a, b) {
  const time = value => { const parsed = Date.parse(value); return Number.isFinite(parsed) ? parsed : Infinity; };
  const left = time(a.createdAt), right = time(b.createdAt);
  return left === right ? 0 : left < right ? -1 : 1;
}
