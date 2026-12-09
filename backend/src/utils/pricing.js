const MAX_LINES = 50;
const MAX_QUANTITY = 20;
const MAX_MODIFIERS = 10;
const MAX_PRICE_PAISE = 100_000_000;
const objectId = /^[a-f\d]{24}$/i;

const problem = (status, message) => Object.assign(new Error(message), { status });

function normalizeOrderItems(items) {
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_LINES) {
    throw problem(400, 'Submit between 1 and 50 order lines.');
  }

  return items.map((line) => {
    if (!line || typeof line !== 'object' || Array.isArray(line)) {
      throw problem(400, 'Each order line must be an object.');
    }
    const { itemId, quantity, variant, modifiers = [], note } = line;
    if (typeof itemId !== 'string' || !objectId.test(itemId)) {
      throw problem(400, 'Each order line requires a valid item ID.');
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      throw problem(400, 'Quantity must be an integer from 1 to 20.');
    }
    if (variant !== undefined && (typeof variant !== 'string' || !variant.trim() || variant.length > 100)) {
      throw problem(400, 'Variant must be a name up to 100 characters.');
    }
    if (!Array.isArray(modifiers) || modifiers.length > MAX_MODIFIERS ||
      modifiers.some((name) => typeof name !== 'string' || !name.trim() || name.length > 100)) {
      throw problem(400, 'Modifiers must be an array of up to 10 valid names.');
    }
    const normalizedModifiers = modifiers.map((name) => name.trim()).sort();
    if (new Set(normalizedModifiers).size !== normalizedModifiers.length) {
      throw problem(400, 'Do not repeat a modifier in the same order line.');
    }
    if (note !== undefined && (typeof note !== 'string' || note.length > 200)) {
      throw problem(400, 'Item notes must be text up to 200 characters.');
    }
    return {
      itemId: itemId.toLowerCase(),
      quantity,
      variant: variant?.trim() ?? null,
      modifiers: normalizedModifiers,
      note: note?.trim() ?? '',
    };
  });
}

function snapshotOption(options, selected, label) {
  const option = options?.find(({ name }) => name === selected);
  if (!option) throw problem(400, `Unknown ${label}: ${selected}.`);
  if (!Number.isSafeInteger(option.deltaPaise) || Math.abs(option.deltaPaise) > MAX_PRICE_PAISE) {
    throw problem(500, 'Menu configuration contains an invalid price.');
  }
  return { name: option.name, deltaPaise: option.deltaPaise };
}

function calculateOrder(lines, menuItems, options = {}) {
  // A numeric third argument remains supported for simple tax-only callers.
  const { taxBps = 0, discountBps = 0, serviceBps = 0 } = typeof options === 'number' ? { taxBps: options } : options;
  if ([taxBps, discountBps, serviceBps].some((rate) => !Number.isInteger(rate) || rate < 0 || rate > 10_000)) {
    throw problem(500, 'Invalid tax, discount or service charge configuration.');
  }
  const menu = new Map(menuItems.map((item) => [String(item._id ?? item.id), item]));
  const items = lines.map((line) => {
    const item = menu.get(line.itemId);
    if (!item || !item.available) throw problem(409, 'An item in your cart is no longer available.');
    if (!Number.isSafeInteger(item.pricePaise) || item.pricePaise < 0 || item.pricePaise > MAX_PRICE_PAISE) {
      throw problem(500, 'Menu configuration contains an invalid price.');
    }
    const variant = line.variant ? snapshotOption(item.variants, line.variant, 'variant') : null;
    const modifiers = line.modifiers.map((name) => snapshotOption(item.modifiers, name, 'modifier'));
    const unitPricePaise = modifiers.reduce((sum, option) => sum + option.deltaPaise,
      item.pricePaise + (variant?.deltaPaise ?? 0));
    if (unitPricePaise < 0 || unitPricePaise > MAX_PRICE_PAISE) {
      throw problem(500, 'Menu configuration produces an invalid item price.');
    }
    return {
      itemId: line.itemId, name: item.name, kitchenStation: item.kitchenStation || 'Kitchen',
      basePricePaise: item.pricePaise, quantity: line.quantity,
      variant, modifiers, note: line.note, unitPricePaise,
      lineTotalPaise: unitPricePaise * line.quantity,
    };
  });
  const subtotalPaise = items.reduce((total, item) => total + item.lineTotalPaise, 0);
  const rate = (amount, bps) => Math.floor((amount * bps + 5_000) / 10_000);
  const discountPaise = rate(subtotalPaise, discountBps);
  const discountedPaise = subtotalPaise - discountPaise;
  const serviceChargePaise = rate(discountedPaise, serviceBps);
  const taxPaise = rate(discountedPaise + serviceChargePaise, taxBps);
  return {
    items, subtotalPaise, discountPaise, discountBps, serviceChargePaise, serviceBps, taxPaise, taxBps,
    totalPaise: discountedPaise + serviceChargePaise + taxPaise,
  };
}

module.exports = { calculateOrder, normalizeOrderItems, problem };
