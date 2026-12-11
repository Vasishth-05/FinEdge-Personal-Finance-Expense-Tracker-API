const express = require('express');

const router = express.Router();

const {
    createBudget,
    getBudgets,
    getBudgetByMonth,
    getBudgetProgress,
    updateBudget,
    deleteBudget
} = require('../controllers/budgetController');
const protect = require('../middleware/authMiddleware');
const {
    validateBudget,
    validateBudgetUpdate,
    validateMonthParam,
    validateObjectIdParam
} = require('../middleware/validator');

// Every budget route needs a logged-in user
router.use(protect);

router.route('/')
    .post(validateBudget, createBudget)
    .get(getBudgets);

router.route('/:month/progress')
    .get(validateMonthParam, getBudgetProgress);

router.route('/:month')
    .get(validateMonthParam, getBudgetByMonth);

router.route('/:id')
    .patch(validateObjectIdParam('id'), validateBudgetUpdate, updateBudget)
    .delete(validateObjectIdParam('id'), deleteBudget);

module.exports = router;
