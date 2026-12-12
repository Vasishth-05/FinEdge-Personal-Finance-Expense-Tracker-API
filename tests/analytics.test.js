const assert = require('node:assert/strict');
const test = require('node:test');
const analytics = require('../utils/analytics');
const { generateInsights } = require('../utils/aiHelper');
const { buildSummary, getSummaryForUser } = require('../services/summaryService');

const transactions = [
    { userId: 'user-1', type: 'income', amount: 1000, category: 'Salary', date: '2024-01-05' },
    { userId: 'user-1', type: 'expense', amount: 100, category: 'Food', date: '2024-01-10' },
    { userId: 'user-1', type: 'expense', amount: 50, category: 'Food', date: '2024-02-10' },
    { userId: 'user-1', type: 'expense', amount: 75, category: 'Transport', date: '2024-02-11' },
    { userId: 'user-2', type: 'income', amount: 9000, category: 'Salary', date: '2024-01-01' },
    { userId: 'user-1', type: 'expense', amount: -5, category: 'Invalid', date: '2024-02-12' },
    { userId: 'user-1', type: 'expense', amount: 10, category: 'Invalid date', date: 'not-a-date' },
    { userId: 'user-1', type: 'transfer', amount: 500, category: 'Other', date: '2024-02-13' }
];

test('calculates independent income, expenses, balance, and savings', () => {
    const userTransactions = analytics.filterTransactionsByUser(transactions, 'user-1');

    assert.equal(analytics.calculateTotalIncome(userTransactions), 1000);
    assert.equal(analytics.calculateTotalExpenses(userTransactions), 235);
    assert.equal(analytics.calculateAvailableBalance(userTransactions), 765);
    assert.equal(analytics.calculateSavingsPercentage(userTransactions), 76.5);
});

test('aggregates expense categories and valid monthly transaction data', () => {
    const userTransactions = analytics.filterTransactionsByUser(transactions, 'user-1');

    assert.deepEqual(analytics.calculateCategoryWiseExpenses(userTransactions), {
        Food: 150,
        'Invalid date': 10,
        Transport: 75
    });
    assert.deepEqual(analytics.calculateMonthlyIncomeAndExpenses(userTransactions), [
        { month: '2024-01', income: 1000, expenses: 100, balance: 900 },
        { month: '2024-02', income: 0, expenses: 125, balance: -125 }
    ]);
    assert.deepEqual(analytics.identifyHighestExpenseCategory(userTransactions), {
        category: 'Food',
        amount: 150
    });
});

test('handles empty transactions and zero income without invalid numeric results', () => {
    assert.equal(analytics.calculateTotalIncome([]), 0);
    assert.equal(analytics.calculateTotalExpenses([]), 0);
    assert.equal(analytics.calculateAvailableBalance([]), 0);
    assert.equal(analytics.calculateSavingsPercentage([]), 0);
    assert.deepEqual(analytics.calculateMonthlyIncomeAndExpenses([]), []);
    assert.equal(analytics.identifyHighestExpenseCategory([]), null);
});

test('builds a summary scoped to one user and includes adjacent-month insights', () => {
    const summary = buildSummary(transactions, 'user-1');

    assert.equal(summary.totals.income, 1000);
    assert.equal(summary.totals.expenses, 235);
    assert.equal(summary.categoryExpenses.Food, 150);
    assert.equal(summary.insights.monthlyExpenseComparisons.length, 1);
    assert.equal(summary.insights.monthlyExpenseComparisons[0].change, 25);
    assert.ok(summary.insights.spendingObservations.some((observation) => observation.includes('increased by 25')));
});

test('loads user transactions asynchronously through the injected adapter', async () => {
    let requestedUserId;
    const summary = await getSummaryForUser({
        userId: 'user-1',
        getTransactionsForUser: async (userId) => {
            requestedUserId = userId;
            return transactions;
        }
    });

    assert.equal(requestedUserId, 'user-1');
    assert.equal(summary.totals.income, 1000);
    assert.throws(() => buildSummary(transactions, undefined), /userId is required/);
});

test('omits monthly comparisons without a contiguous prior month', () => {
    const insights = generateInsights({
        totals: { income: 0, expenses: 0, balance: 0, savingsPercentage: 0 },
        highestExpenseCategory: null,
        monthlyTotals: [{ month: '2024-03', income: 0, expenses: 20 }]
    });

    assert.deepEqual(insights.monthlyExpenseComparisons, []);
    assert.equal(insights.savingsObservations.length, 1);
});
