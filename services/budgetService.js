const mongoose = require('mongoose');
const Budget = require('../models/budgetModel');
const { AppError, NotFoundError, ConflictError } = require('../utils/errors');

const round2 = (n) => Math.round(n * 100) / 100;

const percent = (part, whole) => (whole > 0 ? round2((part / whole) * 100) : 0);

// ---------- CRUD ----------

const createBudget = async (userId, data) => {
    const existing = await Budget.findOne({ user: userId, month: data.month });
    if (existing) {
        throw new ConflictError(`A budget for ${data.month} already exists. Update it instead.`);
    }

    return Budget.create({
        user: userId,
        month: data.month,
        monthlyLimit: data.monthlyLimit,
        savingsTarget: data.savingsTarget,
        categoryLimits: data.categoryLimits
    });
};

// Optional filter: ?year=2026
const getBudgets = async (userId, { year } = {}) => {
    const filter = { user: userId };
    if (year) filter.month = { $regex: `^${year}-` };

    return Budget.find(filter).sort({ month: -1 });
};

const getBudgetByMonth = async (userId, month) => {
    const budget = await Budget.findOne({ user: userId, month });
    if (!budget) throw new NotFoundError(`No budget found for ${month}`);
    return budget;
};

const updateBudget = async (userId, budgetId, data) => {
    // Filtering by user means nobody can update another user's budget
    const budget = await Budget.findOneAndUpdate(
        { _id: budgetId, user: userId },
        { $set: data },
        { returnDocument: 'after', runValidators: true }
    );
    if (!budget) throw new NotFoundError('Budget not found');
    return budget;
};

const deleteBudget = async (userId, budgetId) => {
    const budget = await Budget.findOneAndDelete({ _id: budgetId, user: userId });
    if (!budget) throw new NotFoundError('Budget not found');
    return budget;
};

// ---------- progress (budget vs actual transactions) ----------

// The Transaction model belongs to the Transaction module. It is looked up at
// runtime so the Budget module doesn't break while that module is in progress.
// Expected fields: user, type ('income' | 'expense'), category, amount, date
const getTransactionModel = () => {
    const Transaction = mongoose.models.Transaction;
    if (!Transaction) {
        throw new AppError('Transaction module is not available yet', 501);
    }
    return Transaction;
};

// "2026-12" -> [2026-12-01T00:00:00Z, 2027-01-01T00:00:00Z)
const getMonthRange = (month) => {
    const [year, mon] = month.split('-').map(Number);
    return {
        start: new Date(Date.UTC(year, mon - 1, 1)),
        end: new Date(Date.UTC(year, mon, 1))
    };
};

// Sums the month's transactions per type and category in MongoDB
const getMonthlyTotals = async (userId, month) => {
    const Transaction = getTransactionModel();
    const { start, end } = getMonthRange(month);

    const rows = await Transaction.aggregate([
        {
            $match: {
                user: new mongoose.Types.ObjectId(String(userId)),
                date: { $gte: start, $lt: end }
            }
        },
        {
            $group: {
                _id: { type: '$type', category: { $toLower: '$category' } },
                total: { $sum: '$amount' }
            }
        }
    ]);

    let totalIncome = 0;
    let totalExpense = 0;
    const expenseByCategory = {};

    rows.forEach(({ _id, total }) => {
        if (_id.type === 'income') totalIncome += total;
        if (_id.type === 'expense') {
            totalExpense += total;
            const key = _id.category || 'uncategorized';
            expenseByCategory[key] = (expenseByCategory[key] || 0) + total;
        }
    });

    return { totalIncome, totalExpense, expenseByCategory };
};

// Pure function (no database), so it is easy to unit test
const buildProgressReport = (budget, { totalIncome, totalExpense, expenseByCategory }) => {
    const remainingBudget = budget.monthlyLimit - totalExpense;
    const actualSavings = totalIncome - totalExpense;

    const categoryBreakdown = (budget.categoryLimits || []).map(({ category, limit }) => {
        const spent = expenseByCategory[category] || 0;
        return {
            category,
            limit,
            spent: round2(spent),
            remaining: round2(limit - spent),
            usedPercent: percent(spent, limit),
            isOverLimit: spent > limit
        };
    });

    return {
        month: budget.month,
        monthlyLimit: budget.monthlyLimit,
        savingsTarget: budget.savingsTarget,
        totalIncome: round2(totalIncome),
        totalExpense: round2(totalExpense),
        remainingBudget: round2(remainingBudget),
        budgetUsedPercent: percent(totalExpense, budget.monthlyLimit),
        isOverBudget: totalExpense > budget.monthlyLimit,
        actualSavings: round2(actualSavings),
        savingsProgressPercent: percent(Math.max(actualSavings, 0), budget.savingsTarget),
        isSavingsTargetMet: actualSavings >= budget.savingsTarget,
        categoryBreakdown
    };
};

const getBudgetProgress = async (userId, month) => {
    const budget = await getBudgetByMonth(userId, month);
    const totals = await getMonthlyTotals(userId, month);
    return buildProgressReport(budget, totals);
};

module.exports = {
    createBudget,
    getBudgets,
    getBudgetByMonth,
    updateBudget,
    deleteBudget,
    getBudgetProgress,
    buildProgressReport,
    getMonthRange
};
