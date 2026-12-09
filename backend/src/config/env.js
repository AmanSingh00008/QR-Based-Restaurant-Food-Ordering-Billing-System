const integer = (value, fallback, min, max) => {
  const result = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(result) || result < min || result > max) throw new Error('Invalid numeric configuration');
  return result;
};

function readConfig(env = process.env) {
  const production = env.NODE_ENV === 'production';
  for (const key of ['MONGODB_URI', 'REDIS_URL', 'CLIENT_ORIGINS']) {
    if (production && !env[key]) throw new Error(`Missing ${key}`);
  }
  const clientOrigins = (env.CLIENT_ORIGINS || 'http://localhost:5173,http://localhost:5174')
    .split(',').map((value) => new URL(value.trim()).origin);
  return {
    production,
    clientOrigins,
    port: integer(env.PORT, 4000, 1, 65535),
    mongoUri: env.MONGODB_URI || 'mongodb://127.0.0.1:27017/restaurant_qr_ordering',
    redisUrl: env.REDIS_URL || 'redis://127.0.0.1:6379',
    redisPrefix: env.REDIS_PREFIX || 'qr-restaurant',
    discountBps: integer(env.ORDER_DISCOUNT_BPS, 0, 0, 10000),
    serviceBps: integer(env.ORDER_SERVICE_BPS, 0, 0, 10000),
    taxBps: integer(env.ORDER_TAX_BPS, 0, 0, 10000),
    sessionSeconds: integer(env.SESSION_SECONDS, 28800, 300, 86400)
  };
}
module.exports = { readConfig };
