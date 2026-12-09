const sorted = (values = []) => [...new Set(values)].sort();

export function lineKey(item, options = {}) {
  return JSON.stringify([item.id, options.variant ?? '', sorted(options.modifiers), (options.note ?? '').trim()]);
}

export function addLine(cart, item, options = {}) {
  if (!item.available) return cart;
  const key = lineKey(item, options);
  const variant = (item.variants ?? []).find((choice) => choice.name === options.variant);
  const modifiers = sorted(options.modifiers);
  const extras = (item.modifiers ?? []).filter((choice) => modifiers.includes(choice.name));
  const line = {
    key, itemId: item.id, name: item.name, variant: variant?.name,
    modifiers: extras.map((choice) => choice.name), note: (options.note ?? '').trim(),
    unitPricePaise: item.pricePaise + (variant?.deltaPaise ?? 0) +
      extras.reduce((price, choice) => price + choice.deltaPaise, 0),
    quantity: 1,
  };
  return cart.some((entry) => entry.key === key)
    ? changeQuantity(cart, key, 1)
    : [...cart, line];
}

export function changeQuantity(cart, key, change) {
  return cart.flatMap((line) => {
    if (line.key !== key) return [line];
    const quantity = Math.min(20, line.quantity + change);
    return quantity > 0 ? [{ ...line, quantity }] : [];
  });
}

export function summarizeCart(cart) {
  const lines = cart.map((line) => ({ ...line, lineTotalPaise: line.unitPricePaise * line.quantity }));
  return {
    lines,
    itemCount: lines.reduce((total, line) => total + line.quantity, 0),
    subtotalPaise: lines.reduce((total, line) => total + line.lineTotalPaise, 0),
  };
}

export function orderItems(cart) {
  return cart.map(({ itemId, variant, modifiers, note, quantity }) => ({
    itemId, quantity,
    ...(variant ? { variant } : {}),
    ...(modifiers.length ? { modifiers } : {}),
    ...(note ? { note } : {}),
  }));
}
