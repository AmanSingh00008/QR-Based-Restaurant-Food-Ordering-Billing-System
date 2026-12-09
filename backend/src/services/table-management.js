const { randomBytes } = require('node:crypto');
const Table = require('../models/table.model');
const { fail, validateId, validateTable, validTableToken } = require('./catalog-validation');

function toStaffTable(table) {
  return {
    id: String(table._id),
    name: table.name,
    token: table.token,
    active: table.active,
    capacity: table.capacity ?? 4,
  };
}

function toPublicTable(table) {
  return { id: String(table._id), name: table.name };
}

async function resolvePublicTable(token) {
  if (!validTableToken(token)) throw fail(404, 'Table not found or inactive');
  const table = await Table.findOne({ token, active: true }).select('_id name').lean();
  if (!table) throw fail(404, 'Table not found or inactive');
  return toPublicTable(table);
}

async function listTables() {
  return (await Table.find().sort({ name: 1, _id: 1 }).lean()).map(toStaffTable);
}

function mapTableWriteError(error) {
  if (error.code !== 11000) return error;
  if (error.keyPattern?.name) return fail(409, 'A table with this name already exists');
  return fail(409, 'Could not assign a unique table code; please try again');
}

async function createTable(body) {
  try {
    return toStaffTable(await Table.create(validateTable(body)));
  } catch (error) {
    throw mapTableWriteError(error);
  }
}

async function writeTable(id, updates) {
  try {
    const table = await Table.findByIdAndUpdate(validateId(id),
      { $set: updates }, { new: true, runValidators: true }).lean();
    if (!table) throw fail(404, 'Table not found');
    return toStaffTable(table);
  } catch (error) {
    throw mapTableWriteError(error);
  }
}

function updateTable(id, body) {
  return writeTable(id, validateTable(body, { partial: true }));
}

function rotateTableToken(id) {
  return writeTable(id, { token: randomBytes(32).toString('base64url') });
}

module.exports = { resolvePublicTable, listTables, createTable, updateTable, rotateTableToken, toStaffTable, toPublicTable };
