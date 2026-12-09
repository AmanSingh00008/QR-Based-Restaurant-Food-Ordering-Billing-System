const { Router } = require('express');
const { asyncRoute } = require('../utils/http-error');
const { staffAuthControllers } = require('../controllers/auth/staff-auth.controller');

function createStaffAuthRouter({ Staff, sessions, auth, loginLimit }) {
  const router = Router();
  const handlers = staffAuthControllers(Staff, sessions);
  router.post('/login', loginLimit, asyncRoute(handlers.login));
  router.post('/logout', auth, asyncRoute(handlers.logout));
  router.get('/me', auth, handlers.me);
  return router;
}

module.exports = { createStaffAuthRouter };
