const express = require('express');
const { createSummaryController } = require('../controllers/summaryController');

const createSummaryRouter = ({ getTransactionsForUser, protect }) => {
    if (typeof protect !== 'function') {
        throw new TypeError('protect authentication middleware is required');
    }

    const router = express.Router();
    router.get('/', protect, createSummaryController({ getTransactionsForUser }));
    return router;
};

module.exports = { createSummaryRouter };
