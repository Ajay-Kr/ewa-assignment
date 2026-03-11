const AppError = (message, statusCode) => ({
  message,
  statusCode,
  isOperational: true,
});

module.exports = AppError;
