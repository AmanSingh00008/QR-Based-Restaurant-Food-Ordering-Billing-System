const { Schema, model } = require('mongoose');

const schema = new Schema({
  tableId: { type: Schema.Types.ObjectId, required: true, ref: 'Table' },
  tableName: { type: String, required: true },
  reason: { type: String, required: true, enum: ['assistance', 'bill'] },
  status: { type: String, required: true, enum: ['pending', 'resolved'], default: 'pending' },
  resolvedAt: { type: Date },
  resolvedBy: { type: Schema.Types.ObjectId, ref: 'Staff' },
}, { timestamps: true });

schema.index({ tableId: 1, reason: 1 }, { unique: true, partialFilterExpression: { status: 'pending' } });
schema.index({ status: 1, createdAt: 1 });
module.exports = model('Assistance', schema);
