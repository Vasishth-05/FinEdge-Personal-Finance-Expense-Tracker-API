const budgetService = require('../services/budgetService');
const { BadRequestError } = require('../utils/errors');

// Express 5 passes errors thrown in async handlers straight to the global
// errorHandler, so these controllers don't need try/catch blocks.

// POST /api/v1/budgets
const createBudget = async (req, res) => {
    const budget = await budgetService.createBudget(req.user._id, req.body);

    res.status(201).json({
        success: true,
        message: 'Budget created successfully',
        budget
    });
};

// GET /api/v1/budgets?year=2026
const getBudgets = async (req, res) => {
    const { year } = req.query;
    if (year !== undefined && !/^\d{4}$/.test(year)) {
        throw new BadRequestError('year must be a 4-digit number, e.g. 2026');
    }

    const budgets = await budgetService.getBudgets(req.user._id, { year });

    res.status(200).json({
        success: true,
        count: budgets.length,
        budgets
    });
};

// GET /api/v1/budgets/:month
const getBudgetByMonth = async (req, res) => {
    const budget = await budgetService.getBudgetByMonth(req.user._id, req.params.month);

    res.status(200).json({
        success: true,
        budget
    });
};

// GET /api/v1/budgets/:month/progress
const getBudgetProgress = async (req, res) => {
    const progress = await budgetService.getBudgetProgress(req.user._id, req.params.month);

    res.status(200).json({
        success: true,
        progress
    });
};

// PATCH /api/v1/budgets/:id
const updateBudget = async (req, res) => {
    const budget = await budgetService.updateBudget(req.user._id, req.params.id, req.body);

    res.status(200).json({
        success: true,
        message: 'Budget updated successfully',
        budget
    });
};

// DELETE /api/v1/budgets/:id
const deleteBudget = async (req, res) => {
    await budgetService.deleteBudget(req.user._id, req.params.id);

    res.status(200).json({
        success: true,
        message: 'Budget deleted successfully'
    });
};

module.exports = {
    createBudget,
    getBudgets,
    getBudgetByMonth,
    getBudgetProgress,
    updateBudget,
    deleteBudget
};
