export function matchesDish(item, query) {
  const optionNames = values => Array.isArray(values) ? values.map(option => option?.name) : [];
  const searchText = [item.name, item.description, item.category, ...(Array.isArray(item.tags) ? item.tags : []),
    ...optionNames(item.variants), ...optionNames(item.modifiers)]
    .filter(value => typeof value === 'string').join(' ').normalize('NFKC').toLowerCase();
  return query.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean)
    .every((word) => searchText.includes(word));
}

export function sortDishes(items, mode) {
  if (mode === 'price-low' || mode === 'price-high') {
    const valid = value => Number.isSafeInteger(value) && value >= 0;
    return [...items].sort((a, b) => {
      const left = valid(a.pricePaise), right = valid(b.pricePaise);
      if (!left || !right) return left === right ? 0 : left ? -1 : 1;
      return mode === 'price-low' ? a.pricePaise - b.pricePaise : b.pricePaise - a.pricePaise;
    });
  }
  if (mode === 'prep-fastest') return [...items].sort((a, b) => {
    const minutes = item => Number.isSafeInteger(item.prepMinutes) && item.prepMinutes > 0 ? item.prepMinutes : Infinity;
    const left = minutes(a), right = minutes(b);
    return left === right ? 0 : left < right ? -1 : 1;
  });
  if (mode === 'name') return [...items].sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
  return items;
}
