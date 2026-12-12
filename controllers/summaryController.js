const { getSummaryForUser } = require('../services/summaryService');

const createSummaryController = ({ getTransactionsForUser }) => {
    if (typeof getTransactionsForUser !== 'function') {
        throw new TypeError('getTransactionsForUser must be a function');
    }

    return async (req, res, next) => {
        const user = req.user;
        const userId = user && (user._id !== undefined ? user._id : user.id);

        if (userId === undefined || userId === null || String(userId).trim() === '') {
            return res.status(401).json({ message: 'Authenticated user is required.' });
        }

        try {
            const summary = await getSummaryForUser({ userId, getTransactionsForUser });
            return res.status(200).json(summary);
        } catch (error) {
            return next(error);
        }
    };
};

module.exports = { createSummaryController };
