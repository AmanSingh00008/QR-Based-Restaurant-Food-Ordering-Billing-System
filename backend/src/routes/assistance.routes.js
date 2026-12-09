const { Router } = require('express');
const { asyncRoute } = require('../utils/http-error');
const { requestHelp, listHelp, resolveHelp } = require('../controllers/table/assistance.controller');
function createPublicAssistanceRouter(limit) {
  const router = Router();
  router.post('/tables/:token/assistance', limit, asyncRoute(requestHelp));
  return router;
}
function createStaffAssistanceRouter(requireRoles) {
  const router = Router();
  const authorize = requireRoles('admin', 'cashier');
  router.get('/assistance', authorize, asyncRoute(listHelp));
  router.patch('/assistance/:id', authorize, asyncRoute(resolveHelp));
  return router;
}
module.exports = { createPublicAssistanceRouter, createStaffAssistanceRouter };
