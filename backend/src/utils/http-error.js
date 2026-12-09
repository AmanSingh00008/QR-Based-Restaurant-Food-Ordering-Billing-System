const httpError = (status, message) => Object.assign(new Error(message), { status });
const asyncRoute = (handler) => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

function errorHandler(error, _req, res, next) {
  if (res.headersSent) return next(error);
  if (error.code === 11000) return res.status(409).json({ message: 'This record already exists.' });
  if (error.name === 'ValidationError' || error.name === 'CastError') {
    return res.status(400).json({ message: 'The request contains invalid values.' });
  }
  const status = Number.isInteger(error.status) && error.status >= 400 && error.status < 600 ? error.status : 500;
  if (status >= 500) console.error('API error:', error.code || error.name);
  return res.status(status).json({ message: status === 500 ? 'Something went wrong. Please try again.' : error.message });
}

module.exports = { httpError, asyncRoute, errorHandler };
