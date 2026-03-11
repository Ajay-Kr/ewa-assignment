/*
 * PRODUCTION SQL (PostgreSQL) — what this would look like with a real DB:
 *
 *   BEGIN;
 *     SELECT * FROM employee_wallets WHERE user_id = $1 FOR UPDATE;
 *     -- row-level lock acquired; concurrent requests for same user block here
 *     -- application re-validates available_limit (prevents TOCTOU race)
 *     INSERT INTO transactions (user_id, amount, idempotency_key) VALUES ($1, $2, $3);
 *     -- UNIQUE constraint on idempotency_key rejects duplicates at DB level
 *   COMMIT;
 *
 * In-memory equivalent: per-user Promise-based mutex (acquireLock below).
 */

const { MAX_WITHDRAWALS_PER_MONTH } = require('../config/constants');
const transactionModel = require('../models/transaction.model');
const ewaService = require('../services/ewa.service');
const AppError = require('../utils/AppError');
const { locks } = require('../data/mockData');

const acquireLock = (userId) => {
  return new Promise((resolve) => {
    const prev = locks[userId] || Promise.resolve();
    let releaseLock;
    locks[userId] = new Promise((r) => {
      releaseLock = r;
    });
    prev.then(() => resolve(releaseLock));
  });
};

const processWithdrawal = async (userId, amount, idempotencyKey) => {
  // Idempotency check — reject if this request was already processed
  const existingTxn = transactionModel.findByIdempotencyKey(idempotencyKey);
  if (existingTxn) {
    throw AppError('Duplicate request — this withdrawal has already been processed', 409);
  }

  const releaseLock = await acquireLock(userId);

  try {
    // Re-check idempotency inside lock (another request may have completed while waiting)
    const duplicateCheck = transactionModel.findByIdempotencyKey(idempotencyKey);
    if (duplicateCheck) {
      throw AppError('Duplicate request — this withdrawal has already been processed', 409);
    }

    // Re-calculate limit inside lock to prevent TOCTOU race condition
    const limitData = ewaService.calculateAvailableLimit(userId);

    const monthlyTransactions = transactionModel.getTransactionsByUserIdThisMonth(userId);
    if (monthlyTransactions.length >= MAX_WITHDRAWALS_PER_MONTH) {
      throw AppError(
        `Withdrawal limit of ${MAX_WITHDRAWALS_PER_MONTH} per month exceeded`,
        429
      );
    }

    if (amount > limitData.available_limit) {
      throw AppError(
        `Insufficient balance. Available: ₹${limitData.available_limit}, Requested: ₹${amount}`,
        400
      );
    }

    const newTxn = transactionModel.createTransaction(userId, amount, idempotencyKey);

    return {
      transactionId: newTxn.id,
      userId: newTxn.userId,
      amount: newTxn.amount,
      status: 'success',
      date: newTxn.date,
    };
  } finally {
    releaseLock();
  }
};

module.exports = { processWithdrawal };
