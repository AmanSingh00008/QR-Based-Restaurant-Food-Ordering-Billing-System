export function matchesTable(table, query, status) {
  return String(table.name ?? '').toLowerCase().includes(query.trim().toLowerCase()) &&
    (!status || (status === 'active' ? table.active === true : table.active === false));
}
