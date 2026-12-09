const service = require('../../services/order-service');
const { equalSplit, itemSplit } = require('../../services/order-billing');

const handle = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);
const actorFor = (req) => {
  const actor = req.user ?? req.staff ?? req.auth;
  const id = actor?.id ?? actor?._id ?? actor?.sub;
  return id ? String(id) : undefined;
};

function orderController({ publishOrderUpdate = () => {}, taxBps = 0, discountBps = 0, serviceBps = 0 } = {}) {
  function notify(event, order) {
    const update = {
      event, orderId: String(order._id), tableId: String(order.tableId),
      status: order.status, paymentStatus: order.paymentStatus,
    };
    Promise.resolve()
      .then(() => publishOrderUpdate(update))
      .catch((error) => console.warn('Unable to announce order update:', error?.message ?? 'Unknown error'));
  }

  return {
    place: handle(async (req, res) => {
      const { order, created } = await service.placeOrder(
        req.params.token, req.body?.items, req.get('Idempotency-Key'), { taxBps, discountBps, serviceBps },
      );
      if (created) notify('order.created', order);
      res.status(created ? 201 : 200).json({ order: service.serializeOrder(order) });
    }),
    track: handle(async (req, res) => {
      const order = await service.getTableOrder(req.params.token, req.params.orderId);
      res.json({ order: service.serializeOrder(order) });
    }),
    publicBill: handle(async (req, res) => {
      const order = await service.getTableOrder(req.params.token, req.params.orderId);
      res.json({ bill: service.serializeBill(order) });
    }),
    list: handle(async (req, res) => {
      const orders = await service.listOrders(req.query.status);
      res.json({ orders: orders.map((order) => service.serializeOrder(order, { staff: true })) });
    }),
    status: handle(async (req, res) => {
      const order = await service.updateOrderStatus(
        req.params.id, req.body?.status, req.body?.reason, actorFor(req),
      );
      notify('order.status.changed', order);
      res.json({ order: service.serializeOrder(order, { staff: true }) });
    }),
    payment: handle(async (req, res) => {
      const { order, changed } = await service.recordOrderPayment(req.params.id, {
        method: req.body?.method, amountPaise: req.body?.amountPaise, key: req.get('Idempotency-Key'),
      }, actorFor(req));
      if (changed) notify('order.payment.recorded', order);
      res.json({ order: service.serializeOrder(order, { staff: true }) });
    }),
    refund: handle(async (req, res) => {
      const { order, changed } = await service.recordOrderRefund(req.params.id, {
        reason: req.body?.reason, amountPaise: req.body?.amountPaise, key: req.get('Idempotency-Key'),
      }, actorFor(req));
      if (changed) notify('order.refund.recorded', order);
      res.json({ order: service.serializeOrder(order, { staff: true }) });
    }),
    transfer: handle(async (req, res) => {
      const order = await service.transferOrder(req.params.id, req.body?.tableId, req.body?.reason, actorFor(req));
      notify('order.table.transferred', order);
      res.json({ order: service.serializeOrder(order, { staff: true }) });
    }),
    staffBill: handle(async (req, res) => {
      const order = await service.requireOrder(req.params.id);
      res.json({ bill: service.serializeBill(order) });
    }),
    equalSplit: handle(async (req, res) => {
      const order = await service.requireOrder(req.params.id);
      res.json({ split: equalSplit(order, req.query.count) });
    }),
    itemSplit: handle(async (req, res) => {
      const order = await service.requireOrder(req.params.id);
      res.json({ split: itemSplit(order, req.body?.groups) });
    }),
    report: handle(async (_req, res) => {
      res.json({ report: await service.getSalesReport() });
    }),
  };
}

module.exports = { orderController };
