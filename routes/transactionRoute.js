const express = require('express');

const router = express.Router();

const {
    createTransaction,
    getTransactions,
    getTransactionById,
    updateTransactionById,
    deleteTransactionById
} = require('../controllers/transactionController');
const protect = require('../middleware/authMiddleware')
const {
    validateCreateTransaction,
    validateUpdateTransaction,
    validateTransactionId,
    validateTransactionQuery
} = require('../middleware/transactionValidation')

router.route('/')
    .post(protect, validateCreateTransaction, createTransaction)
    .get(protect, validateTransactionQuery, getTransactions);

router.route('/:id')
    .get(protect, validateTransactionId, getTransactionById)
    .patch(protect, validateTransactionId, validateUpdateTransaction, updateTransactionById)
    .delete(protect, validateTransactionId, deleteTransactionById)

module.exports = router
