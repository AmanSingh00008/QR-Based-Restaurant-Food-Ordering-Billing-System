const { verifyPassword } = require('../../utils/password');
const { httpError } = require('../../utils/http-error');

const DUMMY = `${'0'.repeat(32)}:${'0'.repeat(128)}`;
const userView = (staff) => ({ id: String(staff._id), name: staff.name, role: staff.role });
function staffAuthControllers(Staff, sessions) {
  return {
    async login(req, res) {
      const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = req.body.password;
      if (!email || email.length > 254 || typeof password !== 'string' || !password || password.length > 128) {
        throw httpError(400, 'Enter your email and password.');
      }
      const staff = await Staff.findOne({ email }).select('+passwordHash').lean();
      const verified = await verifyPassword(password, staff?.passwordHash || DUMMY);
      if (!staff?.active || !verified) throw httpError(401, 'Incorrect email or password.');
      const token = await sessions.create(staff._id);
      res.set('Cache-Control', 'no-store').json({ token, user: userView(staff) });
    },
    async logout(req, res) {
      await sessions.revoke(req.sessionToken);
      res.status(204).end();
    },
    me(req, res) { res.json({ user: userView(req.staff) }); },
  };
}

module.exports = { staffAuthControllers };
