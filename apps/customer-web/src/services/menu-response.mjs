const text = (value) => typeof value === 'string' && value.trim().length > 0;
const optionalText = (value) => value == null || typeof value === 'string';
const record = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
const optionalList = (value, predicate) => value == null || (Array.isArray(value) && value.every(predicate));
const choice = (value) => record(value) && text(value.name) && Number.isSafeInteger(value.deltaPaise);
const item = (value) => record(value) && text(value.id) && text(value.name) &&
  typeof value.available === 'boolean' && Number.isSafeInteger(value.pricePaise) && value.pricePaise >= 0 &&
  ['category', 'description', 'imageUrl', 'kitchenStation'].every(key => optionalText(value[key])) &&
  optionalList(value.tags, text) && optionalList(value.allergens, text) &&
  optionalList(value.variants, choice) && optionalList(value.modifiers, choice);

export function validateMenuResponse(data) {
  const { table, items } = record(data) ? data : {};
  if (!record(table) || !text(table.id) || !text(table.name) ||
      !Array.isArray(items) || !items.every(item) ||
      new Set(items.map(value => value.id)).size !== items.length) {
    throw new Error('Unexpected restaurant menu response. Please try again.');
  }
  return data;
}
