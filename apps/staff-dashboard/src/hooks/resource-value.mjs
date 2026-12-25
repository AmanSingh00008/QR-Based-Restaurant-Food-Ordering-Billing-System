const listKeys = new Set(['items', 'tables', 'orders', 'requests', 'users']);

export async function loadResourceValue(request, path, key, signal) {
  const result = await request(path, { signal });
  if (!result || typeof result !== 'object' || !Object.hasOwn(result, key)) {
    throw new Error('The server returned an incomplete response. Please retry.');
  }
  const value = result[key];
  const valid = listKeys.has(key) ? Array.isArray(value) : value && typeof value === 'object' && !Array.isArray(value);
  if (!valid) throw new Error('The server returned an unexpected response. Please retry.');
  return value;
}

export function resourceErrorMessage(error) {
  return typeof error?.message === 'string' && error.message.trim()
    ? error.message
    : 'Could not refresh data. Please retry.';
}
