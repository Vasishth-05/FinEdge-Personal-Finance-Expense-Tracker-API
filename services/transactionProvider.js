const Transaction = require('../models/transactionModel');

const getTransactionsForUser = async (userId) => {
    if (userId === undefined || userId === null || String(userId).trim() === '') {
        throw new TypeError('userId is required');
    }

    return Transaction.find({ user: userId });
};

module.exports = { getTransactionsForUser };
