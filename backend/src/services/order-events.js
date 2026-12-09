const { EventEmitter } = require('node:events');
const allowed = new Set(['order.created', 'order.status.changed', 'order.payment.recorded', 'order.refund.recorded', 'order.table.transferred']);
const clean = (value) => typeof value === 'string' && value.length < 100 ? value : undefined;

function orderEvents(redis, subscriber, prefix) {
  const channel = `${prefix}:order-events`;
  const bus = new EventEmitter();
  bus.setMaxListeners(0);
  return {
    async connect() {
      await subscriber.subscribe(channel, (message) => {
        try {
          const payload = JSON.parse(message);
          if (allowed.has(payload.event) && clean(payload.orderId)) bus.emit('order', payload);
        } catch { /* Ignore malformed external Redis messages. */ }
      });
    },
    async publishOrderUpdate(input) {
      if (!allowed.has(input.event)) return;
      try {
        await redis.publish(channel, JSON.stringify({
          event: input.event,
          orderId: clean(input.orderId),
          tableId: clean(input.tableId),
          status: clean(input.status),
          paymentStatus: clean(input.paymentStatus),
        }));
      } catch (error) {
        // The MongoDB write succeeded; clients can recover via the API.
        console.error('Order event not published:', error.code || error.name);
      }
    },
    stream(_req, res) {
      res.set({
        'Content-Type': 'text/event-stream',
        'Cache-Control': 'no-store, no-transform',
        'X-Accel-Buffering': 'no',
      });
      res.flushHeaders();
      res.write(': connected\n\n');
      const write = (payload) => {
        if (!res.write(`event: order\ndata: ${JSON.stringify(payload)}\n\n`)) res.end();
      };
      bus.on('order', write);
      const heartbeat = setInterval(() => res.write(': heartbeat\n\n'), 20000);
      // Expire long-lived streams so staff authorization is periodically rechecked.
      const expire = setTimeout(() => res.end(), 120000);
      res.once('close', () => {
        bus.off('order', write);
        clearInterval(heartbeat);
        clearTimeout(expire);
      });
    },
  };
}
module.exports = { orderEvents };
