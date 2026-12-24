const normalize = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
export function matchesMenu(item, query, availability) {
  const text = normalize([item.name,item.category,item.description,item.kitchenStation,...(item.tags ?? [])].filter(Boolean).join(' '));
  return normalize(query).trim().split(/\s+/).every(word => text.includes(word)) &&
    (availability === 'available' ? item.available === true : availability === 'sold-out' ? item.available === false : true);
}
