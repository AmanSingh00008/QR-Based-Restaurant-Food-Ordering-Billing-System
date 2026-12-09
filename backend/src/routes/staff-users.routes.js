const { Router } = require('express');
const { asyncRoute } = require('../utils/http-error');
const { staffUsersControllers } = require('../controllers/auth/staff-users.controller');

function createStaffUsersRouter(Staff, requireRoles) {
  const router = Router();
  const handlers = staffUsersControllers(Staff);
  const admin = requireRoles('admin');
  router.get('/users', admin, asyncRoute(handlers.list));
  router.post('/users', admin, asyncRoute(handlers.create));
  router.patch('/users/:id', admin, asyncRoute(handlers.update));
  return router;
}
module.exports = { createStaffUsersRouter };
