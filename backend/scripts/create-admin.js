const { connectMongo } = require('../src/config/mongo');
const { hashPassword } = require('../src/utils/password');
const Staff = require('../src/models/staff.model');

async function createAdmin(env = process.env) {
  const email = env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = env.ADMIN_PASSWORD;
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254
      || !password || password.length < 12 || password.length > 128) {
    throw new Error('Set ADMIN_EMAIL and a unique ADMIN_PASSWORD (12–128 characters).');
  }
  await Staff.init();
  const existing = await Staff.findOne({ email }).lean();
  if (existing) {
    if (existing.role !== 'admin' || !existing.active) throw new Error('This email belongs to a non-active or non-admin record.');
    return existing;
  }
  return Staff.create({
    email, passwordHash: await hashPassword(password),
    name: env.ADMIN_NAME?.trim() || 'Restaurant Admin', role: 'admin', active: true,
  });
}
if (require.main === module) {
  (async () => {
    const db = await connectMongo(process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/restaurant_qr_ordering');
    try { await createAdmin(); console.log('Admin account is ready. Existing passwords are not overwritten.'); }
    finally { await db.close(); }
  })().catch((error) => { console.error(error.message); process.exitCode = 1; });
}
module.exports = { createAdmin };
