const { Router } = require('express');
const { getTableMenu } = require('../controllers/customer/menu.controller');
const { getMenu, addMenuItem, patchMenuItem } = require('../controllers/admin/menu.controller');
const { getTables, addTable, patchTable, postRotateToken } = require('../controllers/table/table.controller');

const publicCatalogRouter = Router();
publicCatalogRouter.get('/tables/:token/menu', getTableMenu);

function createStaffCatalogRouter(requireRoles) {
  const router = Router();
  const requireAdmin = requireRoles('admin');

  router.get('/menu', requireAdmin, getMenu);
  router.post('/menu', requireAdmin, addMenuItem);
  router.patch('/menu/:id', requireAdmin, patchMenuItem);
  router.get('/tables', requireAdmin, getTables);
  router.post('/tables', requireAdmin, addTable);
  router.patch('/tables/:id', requireAdmin, patchTable);
  router.post('/tables/:id/rotate-token', requireAdmin, postRotateToken);

  return router;
}

module.exports = { publicCatalogRouter, createStaffCatalogRouter };
