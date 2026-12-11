const express = require('express');
const router = require('./routes/userRoute')
const transactionRouter = require('./routes/transactionRoute')
const protect = require('./middleware/authMiddleware')
const { createSummaryRouter } = require('./routes/summaryRoutes')
const { getTransactionsForUser } = require('./services/transactionProvider')

const app = express();

app.use(express.json());
app.use('/api/v1/users',router)
app.use('/api/v1/transactions',transactionRouter)
app.use('/api/v1/analytics/summary', createSummaryRouter({
    getTransactionsForUser,
    protect
}))

app.get('/', (req, res) => {
    res.send('FinEdge is running successfully!');
});

module.exports = app;