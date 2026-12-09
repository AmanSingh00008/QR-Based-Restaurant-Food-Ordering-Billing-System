const { listMenuItems } = require('../../services/catalog-menu');
const { resolvePublicTable } = require('../../services/table-management');

async function getTableMenu(req, res, next) {
  try {
    const table = await resolvePublicTable(req.params.token);
    const items = await listMenuItems();
    // An inactive table or rotated code must not return a cached menu.
    res.set('Cache-Control', 'no-store').json({ table, items });
  } catch (error) {
    next(error);
  }
}

module.exports = { getTableMenu };
