const { createApp } = require('./app');
const { readConfig } = require('./config/env');
const { connectMongo } = require('./config/mongo');
const { redisClient } = require('./config/redis');
const { orderEvents } = require('./services/order-events');
const models = ['staff', 'table', 'menu-item', 'order', 'assistance'].map((name) => require(`./models/${name}.model`));
models.push(require('./models/restaurant-settings.model').RestaurantSettings);

async function start() {
  const config = readConfig();
  const redis = redisClient(config.redisUrl);
  const subscriber = redisClient(config.redisUrl, 'subscriber');
  const mongo = await connectMongo(config.mongoUri);
  await Promise.all([redis.connect(), subscriber.connect(), ...models.map((model) => model.init())]);

  const events = orderEvents(redis, subscriber, config.redisPrefix);
  await events.connect();
  const ready = () => mongo.readyState === 1 && redis.isReady && subscriber.isReady;
  const server = createApp({ config, redis, events, ready }).listen(config.port, () => {
    console.log(`Restaurant API listening on port ${config.port}`);
  });
  let closing = false;
  const close = () => {
    if (closing) return;
    closing = true;
    const timer = setTimeout(() => server.closeAllConnections(), 3000);
    timer.unref();
    server.close(async () => {
      const results = await Promise.allSettled([mongo.close(), redis.close(), subscriber.close()]);
      if (results.some((result) => result.status === 'rejected')) process.exitCode = 1;
    });
  };
  process.on('SIGTERM', close);
  process.on('SIGINT', close);
}

start().catch((error) => {
  console.error('API startup failed:', error.code || error.name);
  process.exit(1);
});
