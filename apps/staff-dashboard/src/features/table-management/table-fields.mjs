export function parseTableFields(name, capacity) {
  const normalized = typeof name === 'string' ? name.trim() : '';
  if (!normalized || normalized.length > 80) throw new Error('Table name must be between 1 and 80 characters.');
  if (typeof capacity !== 'string' || !/^\d+$/.test(capacity.trim()) || Number(capacity) < 1 || Number(capacity) > 99) {
    throw new Error('Seats must be a whole number between 1 and 99.');
  }
  return { name: normalized, capacity: Number(capacity) };
}
