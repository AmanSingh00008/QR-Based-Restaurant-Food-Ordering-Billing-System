const { listMenuItems, createMenuItem, updateMenuItem } = require('../../services/catalog-menu');

async function getMenu(_req, res, next) {
  try {
    res.json({ items: await listMenuItems() });
  } catch (error) {
    next(error);
  }
}

async function addMenuItem(req, res, next) {
  try {
    res.status(201).json({ item: await createMenuItem(req.body) });
  } catch (error) {
    next(error);
  }
}

async function patchMenuItem(req, res, next) {
  try {
    res.json({ item: await updateMenuItem(req.params.id, req.body) });
  } catch (error) {
    next(error);
  }
}

module.exports = { getMenu, addMenuItem, patchMenuItem };
