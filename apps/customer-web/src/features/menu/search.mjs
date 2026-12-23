export function matchesDish(item, query) {
  const searchText = [item.name, item.description, item.category, ...(item.tags ?? [])]
    .join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean)
    .every((word) => searchText.includes(word));
}

export function sortDishes(items, mode) {
  if (mode === 'price-low' || mode === 'price-high') {
    return [...items].sort((a, b) => mode === 'price-low' ? a.pricePaise - b.pricePaise : b.pricePaise - a.pricePaise);
  }
  if (mode === 'name') return [...items].sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
  return items;
}
