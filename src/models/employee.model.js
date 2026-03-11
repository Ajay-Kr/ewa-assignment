const { employees } = require('../data/mockData');

const getEmployeeById = (userId) => {
  return employees[userId] || null;
};

module.exports = { getEmployeeById };
