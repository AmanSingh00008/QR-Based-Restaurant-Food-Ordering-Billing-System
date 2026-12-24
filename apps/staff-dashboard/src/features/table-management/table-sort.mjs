export function sortTables(tables, mode) {
  const nameCompare = (a,b) => String(a.name ?? '').localeCompare(String(b.name ?? ''), undefined, {numeric:true,sensitivity:'base'});
  return [...tables].sort((a,b) => mode === 'capacity' ? ((Number(b.capacity)||0) - (Number(a.capacity)||0)) || nameCompare(a,b) : nameCompare(a,b));
}
