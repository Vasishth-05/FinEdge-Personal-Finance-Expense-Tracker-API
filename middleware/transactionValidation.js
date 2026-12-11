const mongoose = require('mongoose')

const isValidType = (type) => type === 'income' || type === 'expense'

const isValidAmount = (amount) => typeof amount === 'number' && amount > 0

const validateCreateTransaction = (req, res, next) => {
    const { type, amount, category } = req.body

    if (!type || amount === undefined || !category) {
        return res.status(400).json({
            message: 'please provide type, amount and category'
        })
    }

    if (!isValidType(type)) {
        return res.status(400).json({
            message: 'type must be income or expense'
        })
    }

    if (!isValidAmount(amount)) {
        return res.status(400).json({
            message: 'amount must be a number greater than 0'
        })
    }

    next()
}

const validateUpdateTransaction = (req, res, next) => {
    const { type, amount, category, description, date } = req.body

    if (
        type === undefined &&
        amount === undefined &&
        category === undefined &&
        description === undefined &&
        date === undefined
    ) {
        return res.status(400).json({
            message: 'please provide at least one field to update'
        })
    }

    if (type !== undefined && !isValidType(type)) {
        return res.status(400).json({
            message: 'type must be income or expense'
        })
    }

    if (amount !== undefined && !isValidAmount(amount)) {
        return res.status(400).json({
            message: 'amount must be a number greater than 0'
        })
    }

    next()
}

const validateTransactionId = (req, res, next) => {
    const { id } = req.params

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({
            message: 'Invalid transaction ID'
        })
    }

    next()
}

const validateTransactionQuery = (req, res, next) => {
    const { type } = req.query

    if (type !== undefined && type !== '' && !isValidType(type)) {
        return res.status(400).json({
            message: 'type must be income or expense'
        })
    }

    next()
}

module.exports = {
    validateCreateTransaction,
    validateUpdateTransaction,
    validateTransactionId,
    validateTransactionQuery
}
