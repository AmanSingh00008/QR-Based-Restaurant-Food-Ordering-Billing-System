export function matchesTable(table, query, status, minimumSeats = '') {
  return String(table.name ?? '').toLowerCase().includes(query.trim().toLowerCase()) &&
    (!minimumSeats || (Number.isSafeInteger(table.capacity) && table.capacity >= Number(minimumSeats))) &&
    (!status || (status === 'active' ? table.active === true : table.active === false));
}
