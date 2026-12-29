const listKeys = new Set(['items', 'tables', 'orders', 'requests', 'users']);

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const text = value => typeof value === 'string' && Boolean(value.trim());
const optionalList = (value, predicate) => value == null || (Array.isArray(value) && value.every(predicate));
const namedChoice = value => typeof value === 'string' || (record(value) && text(value.name));

function validRow(key, row) {
  if (!record(row) || !text(row.id)) return false;
  if (key === 'orders') {
    return optionalList(row.items, item => record(item) && optionalList(item.modifiers, namedChoice) &&
      (item.variant == null || namedChoice(item.variant)));
  }
  if (key === 'items') {
    return optionalList(row.tags, text) && optionalList(row.allergens, text) &&
      optionalList(row.variants, value => record(value) && text(value.name)) &&
      optionalList(row.modifiers, value => record(value) && text(value.name));
  }
  if (key === 'requests') {
    // Unknown dates can still be shown as unavailable, but never resolve an unidentified request.
    return text(row.tableName) && ['bill', 'assistance'].includes(row.reason) &&
      ['pending', 'resolved'].includes(row.status);
  }
  return true;
}

function validList(key, value) {
  return Array.isArray(value) && value.every(row => validRow(key, row)) &&
    new Set(value.map(row => row.id)).size === value.length;
}

export async function loadResourceValue(request, path, key, signal) {
  const result = await request(path, { signal });
  if (!result || typeof result !== 'object' || !Object.hasOwn(result, key)) {
    throw new Error('The server returned an incomplete response. Please retry.');
  }
  const value = result[key];
  const valid = listKeys.has(key) ? validList(key, value) : record(value);
  if (!valid) throw new Error('The server returned an unexpected response. Please retry.');
  return value;
}

export function resourceErrorMessage(error) {
  return typeof error?.message === 'string' && error.message.trim()
    ? error.message
    : 'Could not refresh data. Please retry.';
}
