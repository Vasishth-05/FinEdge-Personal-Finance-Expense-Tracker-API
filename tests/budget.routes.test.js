const request = require('supertest');

const USER_ID = '665f1c2b9d3e4a0012345678';
const BUDGET_ID = '665f1c2b9d3e4a0087654321';

// Pretend the user is logged in (skips JWT + database lookup)
jest.mock('../middleware/authMiddleware', () => (req, res, next) => {
    req.user = { _id: '665f1c2b9d3e4a0012345678' };
    next();
});

// Replace the service so no MongoDB is needed
jest.mock('../services/budgetService');

const budgetService = require('../services/budgetService');
const { NotFoundError, ConflictError } = require('../utils/errors');
const app = require('../app');

const validBudget = {
    month: '2026-12',
    monthlyLimit: 30000,
    savingsTarget: 10000,
    categoryLimits: [{ category: 'food', limit: 8000 }]
};

afterEach(() => jest.resetAllMocks());

describe('POST /api/v1/budgets', () => {
    it('creates a budget and returns 201', async () => {
        budgetService.createBudget.mockResolvedValue({ _id: BUDGET_ID, ...validBudget });

        const res = await request(app).post('/api/v1/budgets').send(validBudget);

        expect(res.status).toBe(201);
        expect(res.body.success).toBe(true);
        expect(res.body.budget.month).toBe('2026-12');
        expect(budgetService.createBudget).toHaveBeenCalledWith(USER_ID, validBudget);
    });

    it('returns 400 when required fields are missing', async () => {
        const res = await request(app).post('/api/v1/budgets').send({});

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.errors).toEqual(
            expect.arrayContaining(['month is required', 'monthlyLimit is required'])
        );
        expect(budgetService.createBudget).not.toHaveBeenCalled();
    });

    it('returns 400 for a bad month format and negative amounts', async () => {
        const res = await request(app)
            .post('/api/v1/budgets')
            .send({ month: '2026-13', monthlyLimit: -5, savingsTarget: 'abc' });

        expect(res.status).toBe(400);
        expect(res.body.errors).toHaveLength(3);
    });

    it('returns 400 for duplicate categories in categoryLimits', async () => {
        const res = await request(app)
            .post('/api/v1/budgets')
            .send({
                ...validBudget,
                categoryLimits: [
                    { category: 'Food', limit: 100 },
                    { category: 'food', limit: 200 }
                ]
            });

        expect(res.status).toBe(400);
        expect(res.body.errors[0]).toMatch(/duplicate category/);
    });

    it('returns 409 when a budget for that month already exists', async () => {
        budgetService.createBudget.mockRejectedValue(new ConflictError('already exists'));

        const res = await request(app).post('/api/v1/budgets').send(validBudget);

        expect(res.status).toBe(409);
        expect(res.body.success).toBe(false);
    });

    it('returns 400 for malformed JSON', async () => {
        const res = await request(app)
            .post('/api/v1/budgets')
            .set('Content-Type', 'application/json')
            .send('{"month": ');

        expect(res.status).toBe(400);
        expect(res.body.message).toMatch(/Malformed JSON/);
    });
});

describe('GET /api/v1/budgets', () => {
    it('lists the user budgets', async () => {
        budgetService.getBudgets.mockResolvedValue([validBudget]);

        const res = await request(app).get('/api/v1/budgets?year=2026');

        expect(res.status).toBe(200);
        expect(res.body.count).toBe(1);
        expect(budgetService.getBudgets).toHaveBeenCalledWith(USER_ID, { year: '2026' });
    });

    it('returns 400 for an invalid year', async () => {
        const res = await request(app).get('/api/v1/budgets?year=26');
        expect(res.status).toBe(400);
    });
});

describe('GET /api/v1/budgets/:month', () => {
    it('returns the budget for that month', async () => {
        budgetService.getBudgetByMonth.mockResolvedValue(validBudget);

        const res = await request(app).get('/api/v1/budgets/2026-12');

        expect(res.status).toBe(200);
        expect(res.body.budget.monthlyLimit).toBe(30000);
    });

    it('returns 404 when there is no budget', async () => {
        budgetService.getBudgetByMonth.mockRejectedValue(new NotFoundError('No budget found'));

        const res = await request(app).get('/api/v1/budgets/2026-11');

        expect(res.status).toBe(404);
    });

    it('returns 400 for an invalid month', async () => {
        const res = await request(app).get('/api/v1/budgets/december');
        expect(res.status).toBe(400);
    });
});

describe('GET /api/v1/budgets/:month/progress', () => {
    it('returns the progress report', async () => {
        budgetService.getBudgetProgress.mockResolvedValue({ month: '2026-12', isOverBudget: false });

        const res = await request(app).get('/api/v1/budgets/2026-12/progress');

        expect(res.status).toBe(200);
        expect(res.body.progress.isOverBudget).toBe(false);
    });
});

describe('PATCH /api/v1/budgets/:id', () => {
    it('updates the budget', async () => {
        budgetService.updateBudget.mockResolvedValue({ ...validBudget, monthlyLimit: 35000 });

        const res = await request(app)
            .patch(`/api/v1/budgets/${BUDGET_ID}`)
            .send({ monthlyLimit: 35000 });

        expect(res.status).toBe(200);
        expect(res.body.budget.monthlyLimit).toBe(35000);
        expect(budgetService.updateBudget).toHaveBeenCalledWith(USER_ID, BUDGET_ID, { monthlyLimit: 35000 });
    });

    it('returns 400 for fields that cannot be updated', async () => {
        const res = await request(app)
            .patch(`/api/v1/budgets/${BUDGET_ID}`)
            .send({ user: 'someone-else', month: '2027-01' });

        expect(res.status).toBe(400);
        expect(budgetService.updateBudget).not.toHaveBeenCalled();
    });

    it('returns 400 for an invalid id', async () => {
        const res = await request(app).patch('/api/v1/budgets/123').send({ monthlyLimit: 1 });
        expect(res.status).toBe(400);
    });
});

describe('DELETE /api/v1/budgets/:id', () => {
    it('deletes the budget', async () => {
        budgetService.deleteBudget.mockResolvedValue({});

        const res = await request(app).delete(`/api/v1/budgets/${BUDGET_ID}`);

        expect(res.status).toBe(200);
        expect(budgetService.deleteBudget).toHaveBeenCalledWith(USER_ID, BUDGET_ID);
    });

    it('returns 404 when the budget does not exist', async () => {
        budgetService.deleteBudget.mockRejectedValue(new NotFoundError('Budget not found'));

        const res = await request(app).delete(`/api/v1/budgets/${BUDGET_ID}`);

        expect(res.status).toBe(404);
    });
});

describe('Unknown routes', () => {
    it('returns 404 JSON', async () => {
        const res = await request(app).get('/api/v1/does-not-exist');
        expect(res.status).toBe(404);
        expect(res.body.success).toBe(false);
    });
});
