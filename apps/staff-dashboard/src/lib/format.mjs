const rupees = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });
export const money = (paise = 0) => rupees.format(paise / 100);
export const statusLabel = (value = '') => value.replaceAll('_', ' ').replace(/^./, (char) => char.toUpperCase());

export function toPaise(value, { allowNegative = false } = {}) {
  const normalized = String(value ?? '').trim();
  if (!/^-?\d+(?:\.\d{1,2})?$/.test(normalized)) throw new Error('Enter a price with up to two decimal places.');
  const [whole, fraction = ''] = normalized.replace(/^-/, '').split('.');
  const magnitude = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  if (!Number.isSafeInteger(magnitude) || magnitude > 100000000 || (!allowNegative && normalized.startsWith('-'))) {
    throw new Error('Price is outside the supported range.');
  }
  return normalized.startsWith('-') ? -magnitude : magnitude;
}

export function tableUrl(token, customerUrl = 'http://localhost:5173/') {
  const url = new URL(customerUrl);
  if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Customer URL must use HTTP or HTTPS.');
  url.searchParams.set('table', token);
  return url.href;
}
