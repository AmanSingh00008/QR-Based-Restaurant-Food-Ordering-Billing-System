const { Router } = require('express');
const { orderController } = require('../controllers/order/order.controller');

function createPublicOrdersRouter(options) {
  const router = Router({ mergeParams: true });
  const controller = orderController(options);
  router.post('/', controller.place);
  router.get('/:orderId', controller.track);
  router.get('/:orderId/bill', controller.publicBill);
  return router;
}

function createStaffOrdersRouter(requireRoles, options) {
  const router = Router();
  const controller = orderController(options);
  const canRead = requireRoles('admin', 'kitchen', 'cashier');
  const canManage = requireRoles('admin', 'kitchen');
  const canBill = requireRoles('admin', 'cashier');
  router.get('/orders', canRead, controller.list);
  router.patch('/orders/:id/status', canManage, controller.status);
  router.patch('/orders/:id/payment', canBill, controller.payment);
  router.patch('/orders/:id/refund', requireRoles('admin'), controller.refund);
  router.patch('/orders/:id/table', requireRoles('admin'), controller.transfer);
  router.get('/orders/:id/bill', canBill, controller.staffBill);
  router.get('/orders/:id/split', canBill, controller.equalSplit);
  router.post('/orders/:id/split', canBill, controller.itemSplit);
  router.get('/reports', canBill, controller.report);
  return router;
}

module.exports = { createPublicOrdersRouter, createStaffOrdersRouter };
