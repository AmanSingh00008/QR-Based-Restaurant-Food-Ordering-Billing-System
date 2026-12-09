const MenuItem = require('../models/menu-item.model');
const { fail, validateId, validateMenuItem } = require('./catalog-validation');

function toMenuItem(item) {
  return {
    id: String(item._id),
    name: item.name,
    category: item.category,
    description: item.description ?? '',
    pricePaise: item.pricePaise,
    available: item.available,
    variants: (item.variants ?? []).map(({ name, deltaPaise }) => ({ name, deltaPaise })),
    modifiers: (item.modifiers ?? []).map(({ name, deltaPaise }) => ({ name, deltaPaise })),
    tags: Array.from(item.tags ?? []),
    allergens: Array.from(item.allergens ?? []),
    imageUrl: item.imageUrl ?? '',
    kitchenStation: item.kitchenStation ?? 'Kitchen',
    prepMinutes: item.prepMinutes ?? null,
  };
}

async function listMenuItems() {
  return (await MenuItem.find().sort({ category: 1, name: 1, _id: 1 }).lean()).map(toMenuItem);
}

async function createMenuItem(body) {
  return toMenuItem(await MenuItem.create(validateMenuItem(body)));
}

async function updateMenuItem(id, body) {
  const item = await MenuItem.findByIdAndUpdate(validateId(id),
    { $set: validateMenuItem(body, { partial: true }) }, { new: true, runValidators: true }).lean();
  if (!item) throw fail(404, 'Menu item not found');
  return toMenuItem(item);
}

module.exports = { listMenuItems, createMenuItem, updateMenuItem, toMenuItem };
