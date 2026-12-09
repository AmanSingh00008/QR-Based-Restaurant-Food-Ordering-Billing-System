const { httpError } = require('../../utils/http-error');
const Assistance = require('../../models/assistance.model');
const Table = require('../../models/table.model');
const view = (request) => ({
  id: String(request._id), tableName: request.tableName, reason: request.reason,
  status: request.status, createdAt: request.createdAt,
});
async function requestHelp(req, res) {
  const reason = req.body?.reason;
  if (!['assistance', 'bill'].includes(reason)) throw httpError(400, 'Choose a valid assistance reason.');
  const table = await Table.findOne({ token: req.params.token, active: true }).lean();
  if (!table) throw httpError(404, 'This table link is invalid or inactive.');
  const filter = { tableId: table._id, reason, status: 'pending' };
  let request;
  try {
    request = await Assistance.findOneAndUpdate(filter, {
      $setOnInsert: { tableName: table.name },
    }, { upsert: true, new: true }).lean();
  } catch (error) {
    if (error.code !== 11000) throw error;
    request = await Assistance.findOne(filter).lean();
    if (!request) throw httpError(409, 'The request changed. Please try again.');
  }
  res.json({ request: view(request) });
}
async function listHelp(_req, res) {
  const requests = await Assistance.find({ status: 'pending' }).sort({ createdAt: 1 }).limit(200).lean();
  res.json({ requests: requests.map(view) });
}
async function resolveHelp(req, res) {
  if (req.body?.status !== 'resolved') throw httpError(400, 'Only resolved is supported.');
  const request = await Assistance.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { status: 'resolved', resolvedAt: new Date(), resolvedBy: req.staff._id },
    { new: true }
  ).lean();
  if (!request) throw httpError(404, 'Pending request not found.');
  res.json({ request: view(request) });
}
module.exports = { requestHelp, listHelp, resolveHelp };
