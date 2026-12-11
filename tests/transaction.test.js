
const request = require('supertest');
const express = require('express');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');

process.env.JWT_SECRET = 'test-secret';

// Mock User Model
jest.mock('../models/userModel', () => ({
    findById: jest.fn()
}));

// Mock Transaction Model
jest.mock('../models/transactionModel', () => ({
    create: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findOneAndDelete: jest.fn()
}));

const User = require('../models/userModel');
const Transaction = require('../models/transactionModel');
const transactionRouter = require('../routes/transactionRoute');

// Create Express application
const buildApp = () => {
    const app = express();

    app.use(express.json());
    app.use('/api/v1/transactions', transactionRouter);

    return app;
};

// Test IDs
const userId = new mongoose.Types.ObjectId();
const otherUserId = new mongoose.Types.ObjectId();
const transactionId = new mongoose.Types.ObjectId();

// JWT Tokens
const token = jwt.sign(
    { id: userId },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
);

const otherToken = jwt.sign(
    { id: otherUserId },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
);

const invalidToken = 'invalid-token';

// Sample Transaction
const fakeTransaction = {
    _id: transactionId,
    type: 'expense',
    amount: 100,
    category: 'Food',
    description: 'Lunch',
    date: new Date('2026-03-10'),
    user: userId
};

// Reset mocks before every test
beforeEach(() => {
    jest.clearAllMocks();

    User.findById.mockImplementation((id) => {
        if (String(id) === String(userId)) {
            return Promise.resolve({
                _id: userId,
                name: 'Test User',
                email: 'test@example.com'
            });
        }

        if (String(id) === String(otherUserId)) {
            return Promise.resolve({
                _id: otherUserId,
                name: 'Other User',
                email: 'other@example.com'
            });
        }

        return Promise.resolve(null);
    });
});

describe('Transaction API', () => {
    const app = buildApp();

    // Helper for GET transactions query chain
    const mockFindChain = (docs = []) => {
        const limit = jest.fn().mockResolvedValue(docs);
        const skip = jest.fn().mockReturnValue({ limit });
        const sort = jest.fn().mockReturnValue({ skip });

        Transaction.find.mockReturnValue({ sort });

        return { sort, skip, limit };
    };

    // ==========================================
    // POST /api/v1/transactions
    // ==========================================

    describe('POST /api/v1/transactions', () => {

        it('creates an income transaction', async () => {
            Transaction.create.mockResolvedValue({
                ...fakeTransaction,
                type: 'income',
                amount: 5000,
                category: 'Salary'
            });

            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'income',
                    amount: 5000,
                    category: 'Salary'
                });

            expect(res.statusCode).toBe(201);
            expect(res.body.transaction.type).toBe('income');
            expect(res.body.transaction.amount).toBe(5000);

            expect(Transaction.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    type: 'income',
                    amount: 5000,
                    category: 'Salary',
                    user: userId
                })
            );
        });

        it('creates an expense transaction', async () => {
            Transaction.create.mockResolvedValue(fakeTransaction);

            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    amount: 100,
                    category: 'Food',
                    description: 'Lunch'
                });

            expect(res.statusCode).toBe(201);
            expect(res.body.transaction.type).toBe('expense');
            expect(res.body.transaction.category).toBe('Food');
        });

        it('creates a transaction with a custom date', async () => {
            Transaction.create.mockResolvedValue({
                ...fakeTransaction,
                date: new Date('2026-04-15')
            });

            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    amount: 250,
                    category: 'Shopping',
                    date: '2026-04-15'
                });

            expect(res.statusCode).toBe(201);

            expect(Transaction.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    date: '2026-04-15',
                    user: userId
                })
            );
        });

        it('rejects transaction when type is missing', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 100,
                    category: 'Food'
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.create).not.toHaveBeenCalled();
        });

        it('rejects transaction when amount is missing', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    category: 'Food'
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.create).not.toHaveBeenCalled();
        });

        it('rejects transaction when category is missing', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    amount: 100
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.create).not.toHaveBeenCalled();
        });

        it('rejects invalid transaction type', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'transfer',
                    amount: 100,
                    category: 'Food'
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.create).not.toHaveBeenCalled();
        });

        it('rejects negative transaction amount', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    amount: -100,
                    category: 'Food'
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.create).not.toHaveBeenCalled();
        });

        it('rejects zero transaction amount', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    amount: 0,
                    category: 'Food'
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.create).not.toHaveBeenCalled();
        });

        it('rejects transaction amount sent as a string', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    amount: '100',
                    category: 'Food'
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.create).not.toHaveBeenCalled();
        });

        it('does not allow unauthorized access', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .send({
                    type: 'expense',
                    amount: 100,
                    category: 'Food'
                });

            expect(res.statusCode).toBe(401);
        });

        it('rejects an invalid JWT token', async () => {
            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${invalidToken}`)
                .send({
                    type: 'expense',
                    amount: 100,
                    category: 'Food'
                });

            expect(res.statusCode).toBe(401);
        });

        it('assigns the logged-in user instead of accepting user from request body', async () => {
            Transaction.create.mockResolvedValue(fakeTransaction);

            await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    amount: 100,
                    category: 'Food',
                    user: otherUserId
                });

            expect(Transaction.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: userId
                })
            );
        });

        it('returns 500 when database creation fails', async () => {
            Transaction.create.mockRejectedValue(
                new Error('Database error')
            );

            const res = await request(app)
                .post('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'expense',
                    amount: 100,
                    category: 'Food'
                });

            expect(res.statusCode).toBe(500);
        });
    });

    // ==========================================
    // GET /api/v1/transactions
    // ==========================================

    describe('GET /api/v1/transactions', () => {

        it('fetches all transactions', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            const res = await request(app)
                .get('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.transactions).toHaveLength(1);
            expect(res.body.total).toBe(1);
        });

        it('returns an empty array when no transactions exist', async () => {
            mockFindChain([]);
            Transaction.countDocuments.mockResolvedValue(0);

            const res = await request(app)
                .get('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.transactions).toHaveLength(0);
            expect(res.body.total).toBe(0);
        });

        it('filters transactions by category', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            const res = await request(app)
                .get('/api/v1/transactions?category=Food')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);

            expect(Transaction.find).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: userId,
                    category: expect.any(RegExp)
                })
            );
        });

        it('filters category without case sensitivity', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            await request(app)
                .get('/api/v1/transactions?category=food')
                .set('Authorization', `Bearer ${token}`);

            const query = Transaction.find.mock.calls[0][0];

            expect(query.category.test('Food')).toBe(true);
            expect(query.category.test('FOOD')).toBe(true);
        });

        it('filters transactions by income type', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            const res = await request(app)
                .get('/api/v1/transactions?type=income')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);

            expect(Transaction.find).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: userId,
                    type: 'income'
                })
            );
        });

        it('filters transactions by expense type', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            const res = await request(app)
                .get('/api/v1/transactions?type=expense')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);

            expect(Transaction.find).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: userId,
                    type: 'expense'
                })
            );
        });

        it('filters transactions by start date', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            const res = await request(app)
                .get('/api/v1/transactions?startDate=2026-03-01')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);

            expect(Transaction.find).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: userId,
                    date: expect.objectContaining({
                        $gte: expect.any(Date)
                    })
                })
            );
        });

        it('filters transactions by end date', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            const res = await request(app)
                .get('/api/v1/transactions?endDate=2026-03-31')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);

            const query = Transaction.find.mock.calls[0][0];

            expect(query.date.$lte).toBeInstanceOf(Date);
            expect(query.date.$lte.getHours()).toBe(23);
            expect(query.date.$lte.getMinutes()).toBe(59);
        });

        it('filters transactions by date range', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            const res = await request(app)
                .get('/api/v1/transactions?startDate=2026-03-01&endDate=2026-03-31')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);

            expect(Transaction.find).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: userId,
                    date: expect.objectContaining({
                        $gte: expect.any(Date),
                        $lte: expect.any(Date)
                    })
                })
            );
        });

        it('supports pagination', async () => {
            const { sort, skip, limit } =
                mockFindChain([fakeTransaction]);

            Transaction.countDocuments.mockResolvedValue(20);

            const res = await request(app)
                .get('/api/v1/transactions?page=2&limit=5')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.page).toBe(2);
            expect(res.body.limit).toBe(5);

            expect(sort).toHaveBeenCalledWith({ date: -1 });
            expect(skip).toHaveBeenCalledWith(5);
            expect(limit).toHaveBeenCalledWith(5);
        });

        it('uses default pagination values', async () => {
            const { skip, limit } = mockFindChain([]);

            Transaction.countDocuments.mockResolvedValue(0);

            const res = await request(app)
                .get('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.page).toBe(1);
            expect(res.body.limit).toBe(10);

            expect(skip).toHaveBeenCalledWith(0);
            expect(limit).toHaveBeenCalledWith(10);
        });

        it('does not allow page number below 1', async () => {
            const { skip } = mockFindChain([]);

            Transaction.countDocuments.mockResolvedValue(0);

            const res = await request(app)
                .get('/api/v1/transactions?page=0&limit=5')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.page).toBe(1);
            expect(skip).toHaveBeenCalledWith(0);
        });

        it('does not allow limit above 100', async () => {
            const { limit } = mockFindChain([]);

            Transaction.countDocuments.mockResolvedValue(0);

            const res = await request(app)
                .get('/api/v1/transactions?page=1&limit=500')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.limit).toBe(100);
            expect(limit).toHaveBeenCalledWith(100);
        });

        it('sorts transactions by newest date first', async () => {
            const { sort } = mockFindChain([fakeTransaction]);

            Transaction.countDocuments.mockResolvedValue(1);

            await request(app)
                .get('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`);

            expect(sort).toHaveBeenCalledWith({ date: -1 });
        });

        it('only fetches transactions belonging to logged-in user', async () => {
            mockFindChain([fakeTransaction]);
            Transaction.countDocuments.mockResolvedValue(1);

            await request(app)
                .get('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`);

            expect(Transaction.find).toHaveBeenCalledWith(
                expect.objectContaining({
                    user: userId
                })
            );
        });

        it('does not allow unauthorized access', async () => {
            const res = await request(app)
                .get('/api/v1/transactions');

            expect(res.statusCode).toBe(401);
        });

        it('rejects invalid type query filter', async () => {
            const res = await request(app)
                .get('/api/v1/transactions?type=transfer')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(400);
            expect(Transaction.find).not.toHaveBeenCalled();
        });

        it('returns 500 when fetching transactions fails', async () => {
            Transaction.find.mockReturnValue({
                sort: jest.fn().mockReturnValue({
                    skip: jest.fn().mockReturnValue({
                        limit: jest.fn().mockRejectedValue(
                            new Error('Database error')
                        )
                    })
                })
            });

            Transaction.countDocuments.mockResolvedValue(0);

            const res = await request(app)
                .get('/api/v1/transactions')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(500);
        });
    });

    // ==========================================
    // GET /api/v1/transactions/:id
    // ==========================================

    describe('GET /api/v1/transactions/:id', () => {

        it('fetches a single transaction', async () => {
            Transaction.findOne.mockResolvedValue(fakeTransaction);

            const res = await request(app)
                .get(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.transaction.id).toBe(String(transactionId));

            expect(Transaction.findOne).toHaveBeenCalledWith({
                _id: String(transactionId),
                user: userId
            });
        });

        it('returns 404 when transaction does not exist', async () => {
            Transaction.findOne.mockResolvedValue(null);

            const res = await request(app)
                .get(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(404);
            expect(Transaction.findOne).toHaveBeenCalled();
        });

        it('rejects invalid ObjectId', async () => {
            const res = await request(app)
                .get('/api/v1/transactions/not-a-valid-id')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(400);
            expect(Transaction.findOne).not.toHaveBeenCalled();
        });

        it('blocks access to another user transaction', async () => {
            Transaction.findOne.mockResolvedValue(null);

            const res = await request(app)
                .get(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${otherToken}`);

            expect(res.statusCode).toBe(404);

            expect(Transaction.findOne).toHaveBeenCalledWith({
                _id: String(transactionId),
                user: otherUserId
            });
        });

        it('does not allow unauthorized access', async () => {
            const res = await request(app)
                .get(`/api/v1/transactions/${transactionId}`);

            expect(res.statusCode).toBe(401);
        });

        it('returns 500 when database query fails', async () => {
            Transaction.findOne.mockRejectedValue(
                new Error('Database error')
            );

            const res = await request(app)
                .get(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(500);
        });
    });

    // ==========================================
    // PATCH /api/v1/transactions/:id
    // ==========================================

    describe('PATCH /api/v1/transactions/:id', () => {

        it('updates transaction amount', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue({
                ...fakeTransaction,
                amount: 150
            });

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 150
                });

            expect(res.statusCode).toBe(200);
            expect(res.body.transaction.amount).toBe(150);

            expect(Transaction.findOneAndUpdate).toHaveBeenCalledWith(
                {
                    _id: String(transactionId),
                    user: userId
                },
                {
                    amount: 150
                },
                {
                    new: true,
                    runValidators: true
                }
            );
        });

        it('updates transaction category', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue({
                ...fakeTransaction,
                category: 'Groceries'
            });

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    category: 'Groceries'
                });

            expect(res.statusCode).toBe(200);
            expect(res.body.transaction.category).toBe('Groceries');
        });

        it('updates transaction type', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue({
                ...fakeTransaction,
                type: 'income'
            });

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'income'
                });

            expect(res.statusCode).toBe(200);
            expect(res.body.transaction.type).toBe('income');
        });

        it('updates transaction description', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue({
                ...fakeTransaction,
                description: 'Monthly grocery shopping'
            });

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    description: 'Monthly grocery shopping'
                });

            expect(res.statusCode).toBe(200);
            expect(res.body.transaction.description)
                .toBe('Monthly grocery shopping');
        });

        it('updates transaction date', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue({
                ...fakeTransaction,
                date: new Date('2026-04-15')
            });

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    date: '2026-04-15'
                });

            expect(res.statusCode).toBe(200);
        });

        it('updates multiple allowed fields', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue({
                ...fakeTransaction,
                amount: 150,
                category: 'Groceries'
            });

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 150,
                    category: 'Groceries'
                });

            expect(res.statusCode).toBe(200);

            expect(Transaction.findOneAndUpdate).toHaveBeenCalledWith(
                {
                    _id: String(transactionId),
                    user: userId
                },
                {
                    amount: 150,
                    category: 'Groceries'
                },
                {
                    new: true,
                    runValidators: true
                }
            );
        });

        it('rejects an empty PATCH request', async () => {
            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({});

            expect(res.statusCode).toBe(400);
            expect(Transaction.findOneAndUpdate).not.toHaveBeenCalled();
        });

        it('rejects invalid transaction type during update', async () => {
            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    type: 'transfer'
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.findOneAndUpdate).not.toHaveBeenCalled();
        });

        it('rejects negative amount during update', async () => {
            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: -100
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.findOneAndUpdate).not.toHaveBeenCalled();
        });

        it('rejects zero amount during update', async () => {
            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 0
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.findOneAndUpdate).not.toHaveBeenCalled();
        });

        it('rejects invalid ObjectId during update', async () => {
            const res = await request(app)
                .patch('/api/v1/transactions/invalid-id')
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 150
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.findOneAndUpdate).not.toHaveBeenCalled();
        });

        it('does not allow updating transaction owner', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue({
                ...fakeTransaction,
                amount: 150
            });

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 150,
                    user: otherUserId
                });

            expect(res.statusCode).toBe(200);

            expect(Transaction.findOneAndUpdate).toHaveBeenCalledWith(
                {
                    _id: String(transactionId),
                    user: userId
                },
                {
                    amount: 150
                },
                {
                    new: true,
                    runValidators: true
                }
            );
        });

        it('rejects request containing only owner field', async () => {
            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    user: otherUserId
                });

            expect(res.statusCode).toBe(400);
            expect(Transaction.findOneAndUpdate).not.toHaveBeenCalled();
        });

        it('returns 404 when transaction does not exist', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue(null);

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 200
                });

            expect(res.statusCode).toBe(404);
        });

        it('prevents updating another user transaction', async () => {
            Transaction.findOneAndUpdate.mockResolvedValue(null);

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${otherToken}`)
                .send({
                    amount: 200
                });

            expect(res.statusCode).toBe(404);

            expect(Transaction.findOneAndUpdate).toHaveBeenCalledWith(
                {
                    _id: String(transactionId),
                    user: otherUserId
                },
                {
                    amount: 200
                },
                {
                    new: true,
                    runValidators: true
                }
            );
        });

        it('does not allow unauthorized access', async () => {
            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .send({
                    amount: 150
                });

            expect(res.statusCode).toBe(401);
        });

        it('returns 500 when update query fails', async () => {
            Transaction.findOneAndUpdate.mockRejectedValue(
                new Error('Database error')
            );

            const res = await request(app)
                .patch(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`)
                .send({
                    amount: 150
                });

            expect(res.statusCode).toBe(500);
        });
    });

    // ==========================================
    // DELETE /api/v1/transactions/:id
    // ==========================================

    describe('DELETE /api/v1/transactions/:id', () => {

        it('deletes a transaction', async () => {
            Transaction.findOneAndDelete.mockResolvedValue(fakeTransaction);

            const res = await request(app)
                .delete(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(200);
            expect(res.body.message)
                .toBe('transaction deleted successfully');

            expect(Transaction.findOneAndDelete).toHaveBeenCalledWith({
                _id: String(transactionId),
                user: userId
            });
        });

        it('returns 404 when transaction does not exist', async () => {
            Transaction.findOneAndDelete.mockResolvedValue(null);

            const res = await request(app)
                .delete(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(404);
        });

        it('rejects invalid ObjectId during deletion', async () => {
            const res = await request(app)
                .delete('/api/v1/transactions/invalid-id')
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(400);
            expect(Transaction.findOneAndDelete).not.toHaveBeenCalled();
        });

        it('prevents deleting another user transaction', async () => {
            Transaction.findOneAndDelete.mockResolvedValue(null);

            const res = await request(app)
                .delete(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${otherToken}`);

            expect(res.statusCode).toBe(404);

            expect(Transaction.findOneAndDelete).toHaveBeenCalledWith({
                _id: String(transactionId),
                user: otherUserId
            });
        });

        it('does not allow unauthorized access', async () => {
            const res = await request(app)
                .delete(`/api/v1/transactions/${transactionId}`);

            expect(res.statusCode).toBe(401);
        });

        it('returns 500 when deletion query fails', async () => {
            Transaction.findOneAndDelete.mockRejectedValue(
                new Error('Database error')
            );

            const res = await request(app)
                .delete(`/api/v1/transactions/${transactionId}`)
                .set('Authorization', `Bearer ${token}`);

            expect(res.statusCode).toBe(500);
        });
    });
});
