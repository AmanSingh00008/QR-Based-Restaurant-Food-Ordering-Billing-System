const express = require('express');
const Staff = require('./models/staff.model');
const { sessions } = require('./services/session');
const { authenticateStaff, requireRoles } = require('./middlewares/staff-auth');
const { rateLimit } = require('./middlewares/rate-limit');
const { clientOrigins } = require('./middlewares/client-origin');
const { createStaffAuthRouter } = require('./routes/staff-auth.routes');
const { createStaffUsersRouter } = require('./routes/staff-users.routes');
const { publicCatalogRouter, createStaffCatalogRouter } = require('./routes/catalog.routes');
const { createPublicOrdersRouter, createStaffOrdersRouter } = require('./routes/order.routes');
const { createPublicAssistanceRouter, createStaffAssistanceRouter } = require('./routes/assistance.routes');
const { publicRestaurantSettingsRouter, createRestaurantSettingsRouter } = require('./routes/restaurant-settings.routes');
const { httpError, errorHandler } = require('./utils/http-error');

function createApp({ config, redis, events, ready }) {
  const app = express();
  const prefix = config.redisPrefix;
  const staffSessions = sessions(redis, prefix, config.sessionSeconds);
  const auth = authenticateStaff(staffSessions, Staff);
  const limiter = (scope, limit, windowSeconds) => rateLimit(redis, { prefix, scope, limit, windowSeconds });
  const orderOptions = { taxBps: config.taxBps, discountBps: config.discountBps, serviceBps: config.serviceBps, publishOrderUpdate: events.publishOrderUpdate };
  app.disable('x-powered-by');
  app.use(clientOrigins(config.clientOrigins));
  app.use(express.json({ limit: '32kb' }));
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.get('/health', (_req, res) => {
    const healthy = ready();
    res.status(healthy ? 200 : 503).json({ status: healthy ? 'ok' : 'unavailable' });
  });
  app.get('/', (_req, res) => res.json({ message: 'Restaurant QR Ordering API' }));
  app.use('/api/public', limiter('public', 600, 60), publicCatalogRouter, publicRestaurantSettingsRouter);
  app.use('/api/public', createPublicAssistanceRouter(limiter('assistance', 30, 60)));
  app.post('/api/public/tables/:token/orders', limiter('order-placement', 60, 60));
  app.use('/api/public/tables/:token/orders', createPublicOrdersRouter(orderOptions));
  app.use('/api/staff', createStaffAuthRouter({ Staff, sessions: staffSessions, auth, loginLimit: limiter('login', 12, 900) }));
  const staff = express.Router();
  staff.use(auth);
  staff.get('/events', limiter('events', 60, 60), events.stream);
  staff.use(createStaffCatalogRouter(requireRoles));
  staff.use(createStaffOrdersRouter(requireRoles, orderOptions));
  staff.use(createStaffUsersRouter(Staff, requireRoles));
  staff.use(createRestaurantSettingsRouter(requireRoles));
  staff.use(createStaffAssistanceRouter(requireRoles));
  app.use('/api/staff', staff);
  app.use((_req, _res, next) => next(httpError(404, 'Endpoint not found.')));
  app.use(errorHandler);
  return app;
}
module.exports = { createApp };
