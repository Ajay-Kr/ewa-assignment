const { v4: uuidv4 } = require('uuid');
const { transactions } = require('../data/mockData');

const getTransactionsByUserIdThisMonth = (userId) => {
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();

  return transactions.filter((txn) => {
    const txnDate = new Date(txn.date);
    return (
      txn.userId === userId &&
      txnDate.getMonth() === currentMonth &&
      txnDate.getFullYear() === currentYear
    );
  });
};

const findByIdempotencyKey = (idempotencyKey) => {
  return transactions.find((txn) => txn.idempotencyKey === idempotencyKey) || null;
};

const createTransaction = (userId, amount, idempotencyKey) => {
  const newTxn = {
    id: uuidv4(),
    userId,
    amount,
    date: new Date().toISOString().split('T')[0],
    idempotencyKey,
  };
  transactions.push(newTxn);
  return newTxn;
};

module.exports = {
  getTransactionsByUserIdThisMonth,
  findByIdempotencyKey,
  createTransaction,
};
