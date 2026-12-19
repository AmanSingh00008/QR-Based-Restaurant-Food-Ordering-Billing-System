export function matchesDish(item, query) {
  const searchText = [item.name, item.description, item.category, ...(item.tags ?? [])]
    .join(' ').toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean)
    .every((word) => searchText.includes(word));
}
