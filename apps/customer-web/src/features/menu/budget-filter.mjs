export function matchesMenuBudget(item, budget) {
  if (budget === "") return true;
  if (typeof budget !== "string" || !/^\d+$/.test(budget)) return false;
  const cap = Number(budget);
  return Number.isSafeInteger(cap) && cap >= 0 && Number.isSafeInteger(item.pricePaise) && item.pricePaise >= 0 && item.pricePaise <= cap;
}
