const { httpError } = require('../utils/http-error');
function clientOrigins(allowed) {
  return (req, res, next) => {
    const origin = req.get('origin');
    if (origin && !allowed.includes(origin)) return next(httpError(403, 'Origin not allowed.'));
    res.vary('Origin');
    if (origin) res.set('Access-Control-Allow-Origin', origin);
    if (req.method === 'OPTIONS') {
      res.set('Access-Control-Allow-Headers', 'Authorization, Content-Type, Idempotency-Key');
      res.set('Access-Control-Allow-Methods', 'GET, POST, PATCH, OPTIONS');
      return res.status(204).end();
    }
    next();
  };
}

module.exports = { clientOrigins };
