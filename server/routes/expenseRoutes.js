const express = require('express');
const router = express.Router();
const {
  addExpense,
  getGroupExpensesAndBalances,
  settleDebt,
} = require('../controllers/expenseController');
const { protect } = require('../middleware/authMiddleware');

router.use(protect);

router.post('/', addExpense);
router.post('/settle', settleDebt);
router.get('/group/:groupId', getGroupExpensesAndBalances);

module.exports = router;
