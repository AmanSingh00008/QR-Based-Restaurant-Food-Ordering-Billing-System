const { randomBytes } = require('node:crypto');
const mongoose = require('mongoose');

const tableSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  token: {
    type: String,
    required: true,
    default: () => randomBytes(32).toString('base64url'),
    match: /^[A-Za-z0-9_-]{8,128}$/,
    unique: true,
  },
  active: { type: Boolean, default: true, required: true },
  capacity: {
    type: Number,
    default: 4,
    required: true,
    min: 1,
    max: 99,
    validate: Number.isInteger,
  },
}, { timestamps: true });

tableSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

module.exports = mongoose.model('Table', tableSchema);
