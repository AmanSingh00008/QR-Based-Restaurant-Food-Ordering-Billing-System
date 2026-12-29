export function matchesTable(table, query, status, minimumSeats = '') {
  const name = typeof table.name === 'string' ? table.name.normalize('NFKC').toLowerCase() : '';
  const words = query.normalize('NFKC').toLowerCase().trim().split(/\s+/).filter(Boolean);
  const matchesCapacity = minimumSeats === '' ||
    (/^[1-9]\d?$/.test(String(minimumSeats)) && Number.isSafeInteger(table.capacity) &&
     table.capacity >= Number(minimumSeats) && table.capacity <= 99);
  return words.every(word => name.includes(word)) && matchesCapacity &&
    (!status || (status === 'active' && table.active === true) ||
      (status === 'disabled' && table.active === false));
}
