const employees = {
  EMP001: {
    userId: 'EMP001',
    name: 'Kunal Sharma',
    grossMonthlySalary: 60000,
    deductionRate: 0.10,
    daysInMonth: 30,
    daysWorkedSoFar: 15,
  },
};

const transactions = [
  {
    id: 'TXN001',
    userId: 'EMP001',
    amount: 5000,
    date: '2026-03-05',
    idempotencyKey: 'key-1',
  },
  {
    id: 'TXN002',
    userId: 'EMP001',
    amount: 2000,
    date: '2026-03-10',
    idempotencyKey: 'key-2',
  },
];

const locks = {};

module.exports = {
  employees,
  transactions,
  locks,
};
