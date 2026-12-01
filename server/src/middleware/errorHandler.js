const AppError = require('../utils/AppError');
const env = require('../config/env');

// Runs when no route matched
function notFound(req, res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

// Central error handler: one place decides what the client sees
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.statusCode || 500;
  let message = err.message;

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Invalid JSON in request body.';
  }
  // Duplicate value (e.g. email already registered)
  else if (err.code === 'ER_DUP_ENTRY') {
    status = 409;
    message = 'A record with that value already exists.';
  }
  // Bad reference (e.g. room id does not exist)
  else if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_NO_REFERENCED_ROW') {
    status = 400;
    message = 'Referenced record does not exist.';
  }
  // Cannot delete because other records depend on it
  // (MySQL reports the plain ER_ROW_IS_REFERENCED when the block happens through a cascade)
  else if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_ROW_IS_REFERENCED') {
    status = 409;
    message = 'This record is in use and cannot be deleted.';
  }
  // Anything unexpected: log it, but never leak details to the client
  else if (!err.isOperational) {
    console.error(err);
    status = 500;
    message = 'Something went wrong on the server.';
  }

  res.status(status).json({
    success: false,
    message,
    ...(env.isProduction ? {} : { stack: err.stack }),
  });
}

module.exports = { notFound, errorHandler };
