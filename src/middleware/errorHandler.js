const { error } = require('../utils/response');

const errorHandler = (err, req, res, _next) => {
  if (err.isOperational) {
    return error(res, err.message, err.statusCode);
  }

  console.error('Unexpected error:', err);
  return error(res, 'Internal Server Error', 500);
};

module.exports = errorHandler;
