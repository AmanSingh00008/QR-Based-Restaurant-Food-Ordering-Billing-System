const { listTables, createTable, updateTable, rotateTableToken } = require('../../services/table-management');

async function getTables(_req, res, next) {
  try {
    res.set('Cache-Control', 'no-store').json({ tables: await listTables() });
  } catch (error) {
    next(error);
  }
}

async function addTable(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store').status(201).json({ table: await createTable(req.body) });
  } catch (error) {
    next(error);
  }
}

async function patchTable(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store').json({ table: await updateTable(req.params.id, req.body) });
  } catch (error) {
    next(error);
  }
}

async function postRotateToken(req, res, next) {
  try {
    res.set('Cache-Control', 'no-store').json({ table: await rotateTableToken(req.params.id) });
  } catch (error) {
    next(error);
  }
}

module.exports = { getTables, addTable, patchTable, postRotateToken };
