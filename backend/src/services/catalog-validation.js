function fail(status, message) {
  return Object.assign(new Error(message), { status });
}

function requireBody(body) {
  if (body === null || typeof body !== 'object' || Array.isArray(body)) {
    throw fail(400, 'A JSON object is required');
  }
}

function rejectUnknownFields(body, allowed) {
  if (Object.keys(body).some((field) => !allowed.includes(field))) {
    throw fail(400, 'Request contains an unknown field');
  }
}

function cleanText(value, field, max, allowEmpty = false) {
  if (typeof value !== 'string' || (!allowEmpty && !value.trim()) || value.trim().length > max) {
    throw fail(400, `${field} must be ${allowEmpty ? 'at most' : 'between 1 and'} ${max} characters`);
  }

  return value.trim();
}

function boundedInteger(value, field, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw fail(400, `${field} must be an integer between ${min} and ${max}`);
  }

  return value;
}

function booleanValue(value, field) {
  if (typeof value !== 'boolean') throw fail(400, `${field} must be true or false`);
  return value;
}

function validateChoices(value, field) {
  if (!Array.isArray(value) || value.length > 20) {
    throw fail(400, `${field} must be a list of at most 20 choices`);
  }

  const names = new Set();
  return value.map((entry) => {
    requireBody(entry);
    rejectUnknownFields(entry, ['name', 'deltaPaise']);
    const name = cleanText(entry.name, `${field} choice name`, 80);
    const key = name.toLowerCase();
    if (names.has(key)) throw fail(400, `${field} contains a duplicate choice name`);
    names.add(key);
    return { name, deltaPaise: boundedInteger(entry.deltaPaise, 'deltaPaise', 0, 100_000_000) };
  });
}

function textList(value, field) {
  if (!Array.isArray(value) || value.length > 12) {
    throw fail(400, `${field} must be a list of at most 12 labels`);
  }
  const result = value.map((label) => cleanText(label, field, 40));
  if (new Set(result.map((label) => label.toLowerCase())).size !== result.length) {
    throw fail(400, `${field} contains a duplicate label`);
  }
  return result;
}

function validMenuImageUrl(value) {
  if (value === '') return true;
  if (typeof value !== 'string' || !/^https?:\/\//i.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

function imageUrlValue(value) {
  const result = cleanText(value, 'imageUrl', 2048, true);
  if (!validMenuImageUrl(result)) throw fail(400, 'imageUrl must use HTTP or HTTPS and must not contain credentials');
  return result;
}

function validateMenuItem(body, { partial = false } = {}) {
  requireBody(body);
  rejectUnknownFields(body, [
    'name', 'category', 'description', 'pricePaise', 'available', 'variants', 'modifiers',
    'tags', 'allergens', 'imageUrl', 'prepMinutes', 'kitchenStation',
  ]);
  const result = {};
  const provided = (field) => Object.hasOwn(body, field);
  if (!partial || provided('name')) result.name = cleanText(body.name, 'name', 120);
  if (!partial || provided('category')) result.category = cleanText(body.category, 'category', 80);
  if (provided('description')) result.description = cleanText(body.description, 'description', 600, true);
  if (!partial || provided('pricePaise')) result.pricePaise = boundedInteger(body.pricePaise, 'pricePaise', 0, 100_000_000);
  if (provided('available')) result.available = booleanValue(body.available, 'available');
  for (const field of ['variants', 'modifiers']) {
    if (provided(field)) result[field] = validateChoices(body[field], field);
  }

  for (const field of ['tags', 'allergens']) {
    if (provided(field)) result[field] = textList(body[field], field);
  }
  if (provided('kitchenStation')) result.kitchenStation = cleanText(body.kitchenStation, 'kitchenStation', 60);
  if (provided('imageUrl')) result.imageUrl = imageUrlValue(body.imageUrl);
  if (provided('prepMinutes')) {
    result.prepMinutes = body.prepMinutes === null ? null : boundedInteger(body.prepMinutes, 'prepMinutes', 1, 180);
  }

  if (partial && !Object.keys(result).length) throw fail(400, 'Provide at least one field to update');
  return result;
}

function validateTable(body, { partial = false } = {}) {
  requireBody(body);
  rejectUnknownFields(body, ['name', 'active', 'capacity']);
  const result = {};
  if (!partial || Object.hasOwn(body, 'name')) result.name = cleanText(body.name, 'name', 80);
  if (Object.hasOwn(body, 'active')) result.active = booleanValue(body.active, 'active');
  if (Object.hasOwn(body, 'capacity')) result.capacity = boundedInteger(body.capacity, 'capacity', 1, 99);

  if (partial && !Object.keys(result).length) throw fail(400, 'Provide at least one field to update');
  return result;
}

function validateId(id) {
  if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)) throw fail(400, 'Invalid ID');
  return id;
}

function validTableToken(token) {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{8,128}$/.test(token);
}

module.exports = { fail, validateMenuItem, validateTable, validateId, validTableToken, validMenuImageUrl };
