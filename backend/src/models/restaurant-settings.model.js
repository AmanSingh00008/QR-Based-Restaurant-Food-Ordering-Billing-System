const mongoose = require('mongoose');
const { validMenuImageUrl } = require('../services/catalog-validation');

const SETTINGS_ID = 'restaurant';
const DEFAULT_SETTINGS = Object.freeze({
  name: 'QR Restaurant',
  logoUrl: '',
  address: '',
  gstNumber: '',
  openingHours: '',
  currency: 'INR',
});
const GST_NUMBER_PATTERN = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[A-Z\d]$/;

const restaurantSettingsSchema = new mongoose.Schema({
  _id: { type: String, default: SETTINGS_ID, enum: [SETTINGS_ID] },
  name: { type: String, trim: true, required: true, maxlength: 120, default: DEFAULT_SETTINGS.name },
  logoUrl: { type: String, trim: true, maxlength: 2048, default: '', validate: validMenuImageUrl },
  address: { type: String, trim: true, maxlength: 500, default: '' },
  gstNumber: {
    type: String,
    trim: true,
    uppercase: true,
    default: '',
    validate: (value) => value === '' || GST_NUMBER_PATTERN.test(value),
  },
  openingHours: { type: String, trim: true, maxlength: 500, default: '' },
  currency: { type: String, enum: ['INR'], default: 'INR', immutable: true },
}, { timestamps: true });

const RestaurantSettings = mongoose.model('RestaurantSettings', restaurantSettingsSchema);
module.exports = { RestaurantSettings, SETTINGS_ID, DEFAULT_SETTINGS, GST_NUMBER_PATTERN };
