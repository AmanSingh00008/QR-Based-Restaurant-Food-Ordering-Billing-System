const { hashPassword } = require('../../utils/password');
const { httpError } = require('../../utils/http-error');

const ROLES = ['admin', 'kitchen', 'cashier'];
const view = (staff) => ({
  id: String(staff._id), name: staff.name, email: staff.email, role: staff.role, active: staff.active,
});
async function normalize(body, required) {
  const data = {};
  const fields = ['name', 'email', 'role', 'active', 'password'];
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some((key) => !fields.includes(key))) {
    throw httpError(400, 'Invalid staff fields.');
  }
  for (const field of ['name', 'email', 'role']) {
    if (!required && !Object.hasOwn(body, field)) continue;
    if (typeof body[field] !== 'string' || !body[field].trim()) throw httpError(400, `Invalid ${field}.`);
    data[field] = body[field].trim();
  }
  if (data.name && data.name.length > 100) throw httpError(400, 'Staff name is too long.');
  if (data.email) {
    data.email = data.email.toLowerCase();
    if (data.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) throw httpError(400, 'Enter a valid email address.');
  }
  if (data.role && !ROLES.includes(data.role)) throw httpError(400, 'Unknown staff role.');
  if (Object.hasOwn(body, 'active')) {
    if (typeof body.active !== 'boolean') throw httpError(400, 'Invalid active flag.');
    data.active = body.active;
  }
  if (required || Object.hasOwn(body, 'password')) {
    if (typeof body.password !== 'string' || body.password.length < 12 || body.password.length > 128) {
      throw httpError(400, 'Use a password between 12 and 128 characters.');
    }
    data.passwordHash = await hashPassword(body.password);
  }
  if (!Object.keys(data).length) throw httpError(400, 'Provide a field to update.');
  return data;
}
function staffUsersControllers(Staff) {
  return {
    async list(_req, res) {
      const users = await Staff.find().sort({ email: 1 }).limit(500).lean();
      res.json({ users: users.map(view) });
    },
    async create(req, res) {
      const user = await Staff.create(await normalize(req.body, true));
      res.status(201).json({ user: view(user) });
    },
    async update(req, res) {
      const data = await normalize(req.body, false);
      const target = await Staff.findById(req.params.id).lean();
      if (!target) throw httpError(404, 'Staff user not found.');
      if (target.role === 'admin' && (data.active === false || (data.role && data.role !== 'admin'))) {
        throw httpError(409, 'Administrator accounts cannot be disabled or demoted here.');
      }
      const user = await Staff.findByIdAndUpdate(req.params.id, data, { new: true, runValidators: true }).lean();
      if (!user) throw httpError(404, 'Staff user not found.');
      res.json({ user: view(user) });
    },
  };
}
module.exports = { staffUsersControllers, normalize };
