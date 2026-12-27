const text = (value) => typeof value === 'string' && value.trim().length > 0;
const optionalText = (value) => value == null || typeof value === 'string';
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const optionalUniqueList = (value, predicate, key, max) => value == null || (
  Array.isArray(value) && value.length <= max && value.every(predicate) &&
  new Set(value.map(entry => key(entry).trim().toLowerCase())).size === value.length
);
const validPaise = value => Number.isSafeInteger(value) && value >= 0 && value <= 100_000_000;
const choice = value => record(value) && text(value.name) && value.name.trim().length <= 80 && validPaise(value.deltaPaise);
const labels = value => optionalUniqueList(value, entry => text(entry) && entry.trim().length <= 40, entry => entry, 12);
const choices = value => optionalUniqueList(value, choice, entry => entry.name, 20);
const item = (value) => record(value) && text(value.id) && text(value.name) &&
  typeof value.available === 'boolean' && validPaise(value.pricePaise) &&
  ['category', 'description', 'imageUrl', 'kitchenStation'].every(key => optionalText(value[key])) &&
  labels(value.tags) && labels(value.allergens) && choices(value.variants) && choices(value.modifiers) &&
  (value.prepMinutes == null || (Number.isInteger(value.prepMinutes) && value.prepMinutes >= 1 && value.prepMinutes <= 180));

export function validateMenuResponse(data) {
  const { table, items } = record(data) ? data : {};
  if (!record(table) || !text(table.id) || !text(table.name) ||
      !Array.isArray(items) || !items.every(item) ||
      new Set(items.map(value => value.id)).size !== items.length) {
    throw new Error('Unexpected restaurant menu response. Please try again.');
  }
  return data;
}
