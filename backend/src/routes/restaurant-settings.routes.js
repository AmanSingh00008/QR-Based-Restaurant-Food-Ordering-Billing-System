const { Router } = require('express');
const { getStaffSettings, getPublicSettings, patchSettings } = require('../controllers/admin/restaurant-settings.controller');

const publicRestaurantSettingsRouter = Router();
publicRestaurantSettingsRouter.get('/settings', getPublicSettings);

function createRestaurantSettingsRouter(requireRoles) {
  const router = Router();
  const requireAdmin = requireRoles('admin');
  router.get('/settings', requireAdmin, getStaffSettings);
  router.patch('/settings', requireAdmin, patchSettings);
  return router;
}

module.exports = { publicRestaurantSettingsRouter, createRestaurantSettingsRouter };
