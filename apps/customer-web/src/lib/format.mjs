const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' });

export const money = (paise) => inr.format((Number.isFinite(paise) ? paise : 0) / 100);
export const label = (value) => String(value ?? '').toLowerCase().split(/[ _-]+/).map((word) => word[0]?.toUpperCase() + word.slice(1)).join(' ');
