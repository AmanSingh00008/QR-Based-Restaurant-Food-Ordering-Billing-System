const { createHash, randomBytes } = require('node:crypto');

const digest = (token) => createHash('sha256').update(token).digest('hex');
function sessions(redis, prefix, ttl) {
  const key = (token) => `${prefix}:session:${digest(token)}`;
  return {
    async create(staffId) {
      const token = randomBytes(32).toString('base64url');
      await redis.set(key(token), String(staffId), { EX: ttl });
      return token;
    },
    async get(token) { return redis.get(key(token)); },
    async revoke(token) { await redis.del(key(token)); },
  };
}

module.exports = { sessions };
