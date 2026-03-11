const ewaService = require('../services/ewa.service');
const { success } = require('../utils/response');

const getLimit = (req, res, next) => {
  try {
    const { userId } = req.params;
    const limitData = ewaService.calculateAvailableLimit(userId);
    return success(res, 'Available withdrawal limit fetched', limitData);
  } catch (err) {
    next(err);
  }
};

module.exports = { getLimit };
