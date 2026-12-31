const normalize = value => String(value ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();
export const menuStation = item => item.kitchenStation || 'Kitchen';
export function menuStations(items) {
  return [...new Set(items.map(menuStation))].sort((a,b) => a.localeCompare(b));
}
export function matchesMenu(item, query, availability, station = '') {
  const text = normalize([item.name,item.category,item.description,menuStation(item),...(item.tags ?? [])].filter(Boolean).join(' '));
  return (!station || menuStation(item) === station) && normalize(query).trim().split(/\s+/).every(word => text.includes(word)) &&
    (availability === 'available' ? item.available === true : availability === 'sold-out' ? item.available === false : true);
}
