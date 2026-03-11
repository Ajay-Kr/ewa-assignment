const success = (res, message, data, statusCode = 200) =>
  res.status(statusCode).json({ status: 'ok', message, data });

const error = (res, message, statusCode = 400) =>
  res.status(statusCode).json({ status: 'error', message, data: null });

module.exports = { success, error };
