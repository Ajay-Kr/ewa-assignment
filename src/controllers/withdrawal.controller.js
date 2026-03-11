const withdrawalService = require('../services/withdrawal.service');
const { success } = require('../utils/response');

const processWithdrawal = async (req, res, next) => {
  try {
    const { userId, amount, idempotencyKey } = req.body;
    const result = await withdrawalService.processWithdrawal(userId, amount, idempotencyKey);
    return success(res, 'Withdrawal processed successfully', result);
  } catch (err) {
    next(err);
  }
};

module.exports = { processWithdrawal };
