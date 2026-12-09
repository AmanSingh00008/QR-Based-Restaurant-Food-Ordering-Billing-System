const { createHash } = require('node:crypto');
const { asyncRoute, httpError } = require('../utils/http-error');

const INCREMENT = "local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],ARGV[1]); end; return {n,redis.call('TTL',KEYS[1])}";
function rateLimit(redis, { prefix, scope, limit, windowSeconds }) {
  return asyncRoute(async (req, res, next) => {
    const ip = createHash('sha256').update(req.ip || 'unknown').digest('hex');
    const [count, ttl] = await redis.eval(INCREMENT, {
      keys: [`${prefix}:limit:${scope}:${ip}`],
      arguments: [String(windowSeconds)],
    });
    if (count > limit) {
      res.set('Retry-After', String(Math.max(1, ttl)));
      throw httpError(429, 'Too many requests. Try again shortly.');
    }
    next();
  });
}

module.exports = { rateLimit };
