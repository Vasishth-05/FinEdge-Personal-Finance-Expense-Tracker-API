const express = require('express');
const router = require('./routes/userRoute')
const budgetRouter = require('./routes/budgetRoute');
const logger = require('./middleware/logger');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const transactionRouter = require('./routes/transactionRoute')
const protect = require('./middleware/authMiddleware')
const { createSummaryRouter } = require('./routes/summaryRoutes')
const { getTransactionsForUser } = require('./services/transactionProvider')

const app = express();

app.use(logger);
app.use(express.json());
app.use('/api/v1/users',router)
app.use('/api/v1/budgets', budgetRouter);
app.use('/api/v1/transactions',transactionRouter)
app.use('/api/v1/analytics/summary', createSummaryRouter({
    getTransactionsForUser,
    protect
}))

app.get('/', (req, res) => {
    res.send('FinEdge is running successfully!');
});

// Must come after all routes
app.use(notFound);
app.use(errorHandler);

module.exports = app;