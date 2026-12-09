const mongoose = require('mongoose');
const { randomUUID } = require('node:crypto');
const { ORDER_STATUSES, PAYMENT_METHODS } = require('../services/order-workflow');

const { Schema } = mongoose;
const money = () => ({ type: Number, required: true, min: 0, validate: Number.isSafeInteger });
const selectedOptionSchema = new Schema({
  name: { type: String, required: true },
  deltaPaise: { type: Number, required: true, validate: Number.isSafeInteger },
}, { _id: false });

const lineSchema = new Schema({
  itemId: { type: Schema.Types.ObjectId, required: true, ref: 'MenuItem' },
  name: { type: String, required: true },
  kitchenStation: { type: String, default: 'Kitchen', maxlength: 80 },
  quantity: { type: Number, required: true, min: 1, max: 20, validate: Number.isInteger },
  basePricePaise: money(),
  unitPricePaise: money(),
  lineTotalPaise: money(),
  variant: { type: selectedOptionSchema, default: null },
  modifiers: { type: [selectedOptionSchema], default: [] },
  note: { type: String, maxlength: 200, default: '' },
}, { _id: false });

const eventSchema = new Schema({
  type: { type: String, enum: ['placed', 'status', 'payment', 'refund', 'transfer'], required: true },
  from: String,
  to: String,
  actorId: String,
  reason: String,
  at: { type: Date, required: true, default: Date.now },
}, { _id: false });

const orderSchema = new Schema({
  _id: { type: String, default: randomUUID },
  tableId: { type: Schema.Types.ObjectId, required: true, ref: 'Table' },
  originalTableId: { type: Schema.Types.ObjectId, required: true, immutable: true, ref: 'Table' },
  tableName: { type: String, required: true },
  tableRevision: { type: Number, default: 0, min: 0, max: 25, validate: Number.isInteger },
  items: { type: [lineSchema], required: true, validate: (arr) => arr.length >= 1 && arr.length <= 50 },
  subtotalPaise: money(),
  discountPaise: { ...money(), default: 0 },
  serviceChargePaise: { ...money(), default: 0 },
  discountBps: { type: Number, min: 0, max: 10_000, default: 0, validate: Number.isInteger },
  serviceBps: { type: Number, min: 0, max: 10_000, default: 0, validate: Number.isInteger },
  taxPaise: money(),
  taxBps: { type: Number, min: 0, max: 10_000, required: true, validate: Number.isInteger },
  totalPaise: money(),
  status: { type: String, enum: ORDER_STATUSES, default: 'placed' },
  paymentStatus: { type: String, enum: ['pending', 'partially_paid', 'paid', 'partially_refunded', 'refunded'], default: 'pending' },
  paidPaise: { ...money(), default: 0 },
  refundedPaise: { ...money(), default: 0 },
  financialRevision: { type: Number, validate: Number.isSafeInteger, min: 0, default: 0 },
  paymentMethod: { type: String, enum: PAYMENT_METHODS, default: null },
  paidAt: { type: Date, default: null },
  receiptNumber: { type: String, default: null },
  payments: { type: [new Schema({
    key: { type: String, default: null },
    method: { type: String, enum: PAYMENT_METHODS, required: true },
    amountPaise: money(),
    requestedAmountPaise: { type: Number, default: null },
    actorId: String,
    at: { type: Date, default: Date.now, required: true },
  }, { _id: false })], default: [] },
  refunds: { type: [new Schema({
    key: { type: String, required: true },
    amountPaise: money(),
    reason: { type: String, required: true, maxlength: 200 },
    actorId: String,
    at: { type: Date, default: Date.now, required: true },
  }, { _id: false })], default: [] },
  idempotencyKey: { type: String, required: true, select: false },
  requestFingerprint: { type: String, required: true, select: false },
  events: { type: [eventSchema], default: [] },
}, { timestamps: true });

orderSchema.index({ originalTableId: 1, idempotencyKey: 1 }, { unique: true });
orderSchema.index({ createdAt: -1, _id: -1 });
orderSchema.index({ status: 1, createdAt: -1, _id: -1 });
orderSchema.index({ paymentStatus: 1, paidAt: -1 });
orderSchema.index({ receiptNumber: 1 }, { unique: true, partialFilterExpression: { receiptNumber: { $type: 'string' } } });

const sequenceSchema = new Schema({
  _id: String,
  value: { type: Number, min: 1, validate: Number.isSafeInteger },
}, { versionKey: false });
const ReceiptSequence = mongoose.models.ReceiptSequence || mongoose.model('ReceiptSequence', sequenceSchema);

// Atomic number allocation gives unique, increasing references; failed/concurrent writes
// may leave gaps. Use a jurisdiction-specific provider if legally gapless numbering is required.
orderSchema.statics.nextReceiptNumber = async function () {
  const allocate = () => ReceiptSequence.findOneAndUpdate(
    { _id: 'restaurant-receipt' },
    { $inc: { value: 1 } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: false },
  ).lean();
  let sequence;
  try {
    sequence = await allocate();
  } catch (error) {
    if (error?.code !== 11000) throw error;
    sequence = await allocate();
  }
  return `RCPT-${String(sequence.value).padStart(8, '0')}`;
};

module.exports = mongoose.models.Order || mongoose.model('Order', orderSchema);
