const { Schema, model } = require('mongoose');
const roles = ['admin', 'kitchen', 'cashier'];
const schema = new Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, maxlength: 254 },
  role: { type: String, required: true, enum: roles },
  passwordHash: { type: String, required: true, select: false },
  active: { type: Boolean, default: true },
}, { timestamps: true });
module.exports = model('Staff', schema);
