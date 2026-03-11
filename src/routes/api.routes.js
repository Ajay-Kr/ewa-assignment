const express = require('express');
const router = express.Router();

const limitController = require('../controllers/limit.controller');
const withdrawalController = require('../controllers/withdrawal.controller');
const { validateWithdrawal } = require('../middleware/validateRequest');

router.get('/limit/:userId', limitController.getLimit);
router.post('/withdraw', validateWithdrawal, withdrawalController.processWithdrawal);

module.exports = router;
