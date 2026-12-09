const { createClient } = require('redis');

function redisClient(url, role = 'commands') {
  const client = createClient({
    url,
    disableOfflineQueue: true,
    socket: {
      connectTimeout: 5000,
      reconnectStrategy: (attempt) => attempt > 4 ? false : Math.min(250 * (attempt + 1), 2000),
    },
  });
  client.on('error', (error) => console.error(`Redis ${role}: ${error.code || error.name}`));
  return client;
}

module.exports = { redisClient };
