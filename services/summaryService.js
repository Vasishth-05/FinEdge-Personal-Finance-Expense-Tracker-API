const {
    calculateFinancialTotals,
    calculateExpenseBreakdown,
    calculateMonthlyIncomeAndExpenses,
    filterTransactionsByUser
} = require('../utils/analytics');
const { generateInsights } = require('../utils/aiHelper');

const buildSummary = (transactions, userId) => {
    const userTransactions = filterTransactionsByUser(transactions, userId);
    const totals = calculateFinancialTotals(userTransactions);
    const { categories: categoryExpenses, highest: highestExpenseCategory } = calculateExpenseBreakdown(userTransactions);
    const monthlyTotals = calculateMonthlyIncomeAndExpenses(userTransactions);

    return {
        totals,
        categoryExpenses,
        monthlyTotals,
        insights: generateInsights({ totals, highestExpenseCategory, monthlyTotals })
    };
};

const getSummaryForUser = async ({ userId, getTransactionsForUser }) => {
    if (typeof getTransactionsForUser !== 'function') {
        throw new TypeError('getTransactionsForUser must be a function');
    }

    const transactions = await getTransactionsForUser(userId);

    if (!Array.isArray(transactions)) {
        throw new TypeError('getTransactionsForUser must resolve to an array');
    }

    return buildSummary(transactions, userId);
};

module.exports = {
    buildSummary,
    getSummaryForUser
};
