const mongoose = require('mongoose');
const { validMenuImageUrl } = require('../services/catalog-validation');

const paiseField = () => ({
  type: Number,
  required: true,
  min: 0,
  max: 100_000_000,
  validate: Number.isInteger,
});

const choiceSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 80 },
  deltaPaise: paiseField(),
}, { _id: false });

const choicesField = () => ({
  type: [choiceSchema],
  default: [],
  validate: {
    validator: (choices) =>
      Array.isArray(choices) && choices.length <= 20 &&
      new Set(choices.map((choice) => choice?.name?.toLowerCase())).size === choices.length,
    message: 'Choice lists must contain at most 20 unique names',
  },
});

const labelsField = () => ({
  type: [{ type: String, trim: true, maxlength: 40, required: true }],
  default: [],
  validate: {
    validator: (labels) =>
      Array.isArray(labels) && labels.length <= 12 &&
      new Set(labels.map((label) => label?.toLowerCase())).size === labels.length,
    message: 'Label lists must contain at most 12 unique labels',
  },
});

const menuItemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 120 },
  category: { type: String, required: true, trim: true, maxlength: 80 },
  description: { type: String, trim: true, maxlength: 600, default: '' },
  pricePaise: paiseField(),
  available: { type: Boolean, required: true, default: true },
  variants: choicesField(),
  modifiers: choicesField(),
  tags: labelsField(),
  allergens: labelsField(),
  imageUrl: { type: String, trim: true, maxlength: 2048, default: '', validate: validMenuImageUrl },
  kitchenStation: { type: String, trim: true, maxlength: 60, default: 'Kitchen' },
  prepMinutes: { type: Number, min: 1, max: 180, default: null,
    validate: (minutes) => minutes === null || Number.isInteger(minutes) },
}, { timestamps: true });

menuItemSchema.index({ category: 1, name: 1, _id: 1 });

module.exports = mongoose.model('MenuItem', menuItemSchema);
