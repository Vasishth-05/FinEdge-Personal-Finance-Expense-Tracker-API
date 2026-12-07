jest.mock('../models/budgetModel');

const Budget = require('../models/budgetModel');
const budgetService = require('../services/budgetService');
const { ConflictError, NotFoundError } = require('../utils/errors');

const USER_ID = '665f1c2b9d3e4a0012345678';

afterEach(() => jest.resetAllMocks());

describe('buildProgressReport', () => {
    const budget = {
        month: '2026-12',
        monthlyLimit: 20000,
        savingsTarget: 10000,
        categoryLimits: [
            { category: 'food', limit: 5000 },
            { category: 'travel', limit: 2000 }
        ]
    };

    it('calculates spending, savings and category usage', () => {
        const report = budgetService.buildProgressReport(budget, {
            totalIncome: 40000,
            totalExpense: 15000,
            expenseByCategory: { food: 6000, rent: 9000 }
        });

        expect(report).toMatchObject({
            totalIncome: 40000,
            totalExpense: 15000,
            remainingBudget: 5000,
            budgetUsedPercent: 75,
            isOverBudget: false,
            actualSavings: 25000,
            savingsProgressPercent: 250,
            isSavingsTargetMet: true
        });
        expect(report.categoryBreakdown).toEqual([
            { category: 'food', limit: 5000, spent: 6000, remaining: -1000, usedPercent: 120, isOverLimit: true },
            { category: 'travel', limit: 2000, spent: 0, remaining: 2000, usedPercent: 0, isOverLimit: false }
        ]);
    });

    it('flags overspending and negative savings', () => {
        const report = budgetService.buildProgressReport(budget, {
            totalIncome: 10000,
            totalExpense: 25000,
            expenseByCategory: {}
        });

        expect(report.isOverBudget).toBe(true);
        expect(report.remainingBudget).toBe(-5000);
        expect(report.actualSavings).toBe(-15000);
        expect(report.savingsProgressPercent).toBe(0);
        expect(report.isSavingsTargetMet).toBe(false);
    });

    it('avoids dividing by zero when limit and target are 0', () => {
        const report = budgetService.buildProgressReport(
            { month: '2026-12', monthlyLimit: 0, savingsTarget: 0, categoryLimits: [] },
            { totalIncome: 0, totalExpense: 0, expenseByCategory: {} }
        );

        expect(report.budgetUsedPercent).toBe(0);
        expect(report.savingsProgressPercent).toBe(0);
    });
});

describe('getMonthRange', () => {
    it('covers the whole month, including the December to January rollover', () => {
        const { start, end } = budgetService.getMonthRange('2026-12');
        expect(start.toISOString()).toBe('2026-12-01T00:00:00.000Z');
        expect(end.toISOString()).toBe('2027-01-01T00:00:00.000Z');
    });
});

describe('createBudget', () => {
    it('throws ConflictError when the month already has a budget', async () => {
        Budget.findOne.mockResolvedValue({ _id: 'existing' });

        await expect(
            budgetService.createBudget(USER_ID, { month: '2026-12', monthlyLimit: 100 })
        ).rejects.toBeInstanceOf(ConflictError);
        expect(Budget.create).not.toHaveBeenCalled();
    });

    it('creates the budget for the logged-in user', async () => {
        Budget.findOne.mockResolvedValue(null);
        Budget.create.mockResolvedValue({ _id: 'new' });

        await budgetService.createBudget(USER_ID, { month: '2026-12', monthlyLimit: 100 });

        expect(Budget.create).toHaveBeenCalledWith(
            expect.objectContaining({ user: USER_ID, month: '2026-12', monthlyLimit: 100 })
        );
    });
});

describe('updateBudget / deleteBudget', () => {
    it('only touches budgets owned by the user', async () => {
        Budget.findOneAndUpdate.mockResolvedValue({ _id: 'b1' });

        await budgetService.updateBudget(USER_ID, 'b1', { monthlyLimit: 500 });

        expect(Budget.findOneAndUpdate).toHaveBeenCalledWith(
            { _id: 'b1', user: USER_ID },
            { $set: { monthlyLimit: 500 } },
            { returnDocument: 'after', runValidators: true }
        );
    });

    it('throws NotFoundError when deleting a missing budget', async () => {
        Budget.findOneAndDelete.mockResolvedValue(null);

        await expect(budgetService.deleteBudget(USER_ID, 'b1')).rejects.toBeInstanceOf(NotFoundError);
    });
});
