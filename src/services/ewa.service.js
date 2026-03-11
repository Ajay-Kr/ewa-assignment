const { MAX_WITHDRAWALS_PER_MONTH } = require('../config/constants');
const employeeModel = require('../models/employee.model');
const transactionModel = require('../models/transaction.model');
const AppError = require('../utils/AppError');

const calculateAvailableLimit = (userId) => {
  const employee = employeeModel.getEmployeeById(userId);

  if (!employee) {
    throw AppError('Employee not found', 404);
  }

  const { grossMonthlySalary, deductionRate, daysInMonth, daysWorkedSoFar } = employee;

  // Net salary after standard deductions (TDS/PF)
  const netMonthlySalary = grossMonthlySalary * (1 - deductionRate);

  // Pro-rated net earnings based on days worked
  const netEarnedSoFar = netMonthlySalary * (daysWorkedSoFar / daysInMonth);

  const monthlyTransactions = transactionModel.getTransactionsByUserIdThisMonth(userId);
  const totalWithdrawnThisMonth = monthlyTransactions.reduce((sum, txn) => sum + txn.amount, 0);
  const withdrawalCount = monthlyTransactions.length;

  const availableLimit = Math.max(0, netEarnedSoFar - totalWithdrawnThisMonth);
  const isEligibleForWithdrawal = withdrawalCount < MAX_WITHDRAWALS_PER_MONTH && availableLimit > 0;

  return {
    net_earned_so_far: netEarnedSoFar,
    total_withdrawn_this_month: totalWithdrawnThisMonth,
    available_limit: availableLimit,
    is_eligible_for_withdrawal: isEligibleForWithdrawal,
  };
};

module.exports = { calculateAvailableLimit };
