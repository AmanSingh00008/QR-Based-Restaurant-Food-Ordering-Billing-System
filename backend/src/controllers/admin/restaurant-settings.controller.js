const {
  RestaurantSettings, SETTINGS_ID, DEFAULT_SETTINGS, GST_NUMBER_PATTERN,
} = require('../../models/restaurant-settings.model');
const { fail, validMenuImageUrl } = require('../../services/catalog-validation');

const PATCH_FIELD_LIMITS = Object.freeze({
  name: 120, logoUrl: 2048, address: 500, gstNumber: 15, openingHours: 500,
});

function validateSettingsPatch(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Object.keys(input).length) {
    throw fail(400, 'Provide at least one setting to update');
  }
  const patch = {};
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(PATCH_FIELD_LIMITS, key)) throw fail(400, 'Settings request contains an unknown field');
    if (typeof value !== 'string' || value.trim().length > PATCH_FIELD_LIMITS[key]) {
      throw fail(400, `${key} must be text with at most ${PATCH_FIELD_LIMITS[key]} characters`);
    }
    patch[key] = value.trim();
  }
  if (patch.name === '') throw fail(400, 'Restaurant name is required');
  if (patch.logoUrl !== undefined && !validMenuImageUrl(patch.logoUrl)) {
    throw fail(400, 'logoUrl must use HTTP or HTTPS and must not contain credentials');
  }
  if (patch.gstNumber) {
    patch.gstNumber = patch.gstNumber.toUpperCase();
    if (!GST_NUMBER_PATTERN.test(patch.gstNumber)) throw fail(400, 'GST number is not in GSTIN format');
  }
  return patch;
}

function serializeSettings(value, { isPublic = false } = {}) {
  const settings = Object.fromEntries(Object.entries(DEFAULT_SETTINGS).map(([key, fallback]) => [key, value?.[key] ?? fallback]));
  if (isPublic) delete settings.gstNumber;
  return settings;
}

async function getStaffSettings(_req, res, next) {
  try {
    const document = await RestaurantSettings.findById(SETTINGS_ID).lean();
    res.json({ settings: serializeSettings(document) });
  } catch (error) {
    next(error);
  }
}

async function getPublicSettings(_req, res, next) {
  try {
    const document = await RestaurantSettings.findById(SETTINGS_ID).lean();
    res.json({ settings: serializeSettings(document, { isPublic: true }) });
  } catch (error) {
    next(error);
  }
}

async function patchSettings(req, res, next) {
  try {
    const patch = validateSettingsPatch(req.body);
    const document = await RestaurantSettings.findByIdAndUpdate(SETTINGS_ID, { $set: patch }, {
      new: true, runValidators: true, upsert: true, setDefaultsOnInsert: true,
    }).lean();
    res.json({ settings: serializeSettings(document) });
  } catch (error) {
    next(error);
  }
}

module.exports = { getStaffSettings, getPublicSettings, patchSettings, serializeSettings, validateSettingsPatch };
