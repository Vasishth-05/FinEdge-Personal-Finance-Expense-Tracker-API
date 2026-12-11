const request = require('supertest');

jest.mock('jsonwebtoken', () => ({
    verify: jest.fn(),
    sign: jest.fn()
}));

jest.mock('../models/userModel', () => ({
    findById: jest.fn()
}));

jest.mock('../models/transactionModel', () => ({
    find: jest.fn()
}));

const jwt = require('jsonwebtoken');
const User = require('../models/userModel');
const Transaction = require('../models/transactionModel');
const app = require('../app');
const { getTransactionsForUser } = require('../services/transactionProvider');

describe('Analytics summary API', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        process.env.JWT_SECRET = 'test-secret';
    });

    test('rejects unauthenticated summary requests', async () => {
        const response = await request(app).get('/api/v1/analytics/summary');

        expect(response.status).toBe(401);
        expect(response.body.message).toBe('Not authorized. Token missing');
    });

    test('queries only transactions for the authenticated user', async () => {
        jwt.verify.mockReturnValue({ id: 'user-1' });
        User.findById.mockResolvedValue({ _id: 'user-1' });
        Transaction.find.mockResolvedValue([
            { user: 'user-1', type: 'income', amount: 1000, category: 'Salary', date: '2026-12-01' },
            { user: 'user-1', type: 'expense', amount: 250, category: 'Food', date: '2026-12-05' },
            { user: 'user-2', type: 'income', amount: 9000, category: 'Salary', date: '2026-12-01' }
        ]);

        const response = await request(app)
            .get('/api/v1/analytics/summary')
            .set('Authorization', 'Bearer valid-token');

        expect(response.status).toBe(200);
        expect(Transaction.find).toHaveBeenCalledWith({ user: 'user-1' });
        expect(response.body.totals).toEqual({
            income: 1000,
            expenses: 250,
            balance: 750,
            savingsPercentage: 75
        });
        expect(response.body.categoryExpenses).toEqual({ Food: 250 });
        expect(response.body.monthlyTotals).toEqual([
            { month: '2026-12', income: 1000, expenses: 250, balance: 750 }
        ]);
    });

    test('returns an empty summary for a user with no transactions', async () => {
        jwt.verify.mockReturnValue({ id: 'user-empty' });
        User.findById.mockResolvedValue({ _id: 'user-empty' });
        Transaction.find.mockResolvedValue([]);

        const response = await request(app)
            .get('/api/v1/analytics/summary')
            .set('Authorization', 'Bearer valid-token');

        expect(response.status).toBe(200);
        expect(response.body.totals).toEqual({
            income: 0,
            expenses: 0,
            balance: 0,
            savingsPercentage: 0
        });
        expect(response.body.categoryExpenses).toEqual({});
        expect(response.body.monthlyTotals).toEqual([]);
    });

    test('transaction provider rejects a missing user id and queries the model by user', async () => {
        Transaction.find.mockResolvedValue([]);

        await expect(getTransactionsForUser(undefined)).rejects.toThrow('userId is required');

        await getTransactionsForUser('user-1');
        expect(Transaction.find).toHaveBeenCalledWith({ user: 'user-1' });
    });
});
