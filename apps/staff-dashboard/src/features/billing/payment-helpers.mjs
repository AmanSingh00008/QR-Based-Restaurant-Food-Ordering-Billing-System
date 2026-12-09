import { toPaise } from '../../lib/format.mjs';

export function positiveAmount(input) {
  const paise = toPaise(input);
  if (paise <= 0) throw new Error('Enter an amount greater than zero.');
  return paise;
}

export function operationKey() {
  if (typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 15) | 64;
  bytes[8] = (bytes[8] & 63) | 128;
  const hex = Array.from(bytes, (value) => value.toString(16).padStart(2, '0')).join('');
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

export function splitItemGroups(length, selected) {
  const left = [], right = [];
  for (let index = 0; index < length; index++) (selected.has(index) ? left : right).push(index);
  if (!left.length || !right.length) throw new Error('Put at least one item on each side of the split.');
  return [left, right];
}
