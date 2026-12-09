const { httpError, asyncRoute } = require('../utils/http-error');

function authenticateStaff(sessions, Staff) {
  return asyncRoute(async (req, _res, next) => {
    const token = /^Bearer ([\w-]{43})$/i.exec(req.get('authorization') || '')?.[1];
    if (!token) throw httpError(401, 'Staff sign-in required.');
    const id = await sessions.get(token);
    const staff = id && await Staff.findById(id).lean();
    if (!staff || !staff.active) throw httpError(401, 'Session expired. Sign in again.');
    req.staff = staff;
    req.sessionToken = token;
    next();
  });
}

const requireRoles = (...roles) => (req, _res, next) => roles.includes(req.staff?.role)
  ? next() : next(httpError(403, 'Your staff role cannot perform this action.'));

module.exports = { authenticateStaff, requireRoles };
