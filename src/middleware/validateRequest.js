const { error } = require('../utils/response');

const validateWithdrawal = (req, res, next) => {
  const { userId, amount, idempotencyKey } = req.body;

  if (!userId || amount === undefined || amount === null || !idempotencyKey) {
    return error(res, 'Missing required fields: userId, amount, idempotencyKey', 400);
  }

  if (typeof amount !== 'number' || amount <= 0) {
    return error(res, 'Amount must be a positive number', 400);
  }

  if (typeof userId !== 'string' || userId.trim() === '') {
    return error(res, 'userId must be a non-empty string', 400);
  }

  if (typeof idempotencyKey !== 'string' || idempotencyKey.trim() === '') {
    return error(res, 'idempotencyKey must be a non-empty string', 400);
  }

  next();
};

module.exports = { validateWithdrawal };
