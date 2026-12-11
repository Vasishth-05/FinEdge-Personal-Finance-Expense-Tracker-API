require('dotenv').config();
const Transaction = require('../models/transactionModel')

const createTransaction = async (req,res) => {
    try {
        const {type,amount,category,description,date} = req.body;

        const transaction = await Transaction.create({
            type,
            amount,
            category,
            description,
            date,
            user: req.user._id
        })

        return res.status(201).json({
            message: 'transaction created successfully',
            transaction : {
                id : transaction._id,
                type: transaction.type,
                amount: transaction.amount,
                category: transaction.category,
                description: transaction.description,
                date: transaction.date
            }
        })
    } catch (error) {
        console.error('Internal server error', error.message)
        return res.status(500).json({
            message: 'Internal server error'
        })
    }
}

const getTransactions = async (req,res) => {
    try {
        
        const {category,type,startDate,endDate,page,limit} = req.query;

        const query = {
            user: req.user._id
        }

        if(category){
            query.category = new RegExp(`^${category.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
        }

        if(type){
            query.type = type
        }

        if(startDate || endDate){
            query.date = {}

            if(startDate){
                query.date.$gte = new Date(startDate)
            }

            if(endDate){
                const end = new Date(endDate)
                end.setHours(23,59,59,999)
                query.date.$lte = end
            }
        }

        const pageNum = Math.max(parseInt(page,10) || 1, 1)
        const limitNum = Math.min(Math.max(parseInt(limit,10) || 10, 1), 100)
        const skip = (pageNum - 1) * limitNum

        const [transactions,total] = await Promise.all([
            Transaction.find(query).sort({date:-1}).skip(skip).limit(limitNum),
            Transaction.countDocuments(query)
        ])

        return res.status(200).json({
            message: 'transactions found successfully',
            total,
            page: pageNum,
            limit: limitNum,
            transactions
        })

    } catch (error) {
        console.error('Server errors',error.message)
        return res.status(500).json({
            message: 'Internal server error'
        })
    }
}

const getTransactionById = async (req,res) => {
    try {
        const id = req.params.id;

        const findTransactionById = await Transaction.findOne({
            _id:id,
            user:req.user._id
        })

        if(!findTransactionById){
            return res.status(404).json({
                message: 'Transaction not found'
            })
        }

        return res.status(200).json({
            message: 'transaction found successfully',
            transaction: {
                id : findTransactionById._id,
                type: findTransactionById.type,
                amount: findTransactionById.amount,
                category: findTransactionById.category,
                description: findTransactionById.description,
                date: findTransactionById.date
            }
        })

    } catch (error) {
        console.error('Server errors',error.message)
        return res.status(500).json({
            message: 'Internal server error'
        })
    }
}

const updateTransactionById = async(req,res) => {
    try {
        const id = req.params.id;
        const {type,amount,category,description,date} = req.body;

        const updates = {}
        if(type !== undefined) updates.type = type
        if(amount !== undefined) updates.amount = amount
        if(category !== undefined) updates.category = category
        if(description !== undefined) updates.description = description
        if(date !== undefined) updates.date = date

        const updateTransaction = await Transaction.findOneAndUpdate(
            {
                _id:id,
                user:req.user._id
            },
            updates,
            {
                new:true,
                runValidators:true
            }
        );

        if(!updateTransaction){
                return res.status(404).json({
                    message: 'Transaction not found'
                })
            }

        return res.status(200).json({
            message: 'transaction updated successfully',
            transaction: {
                id : updateTransaction._id,
                type: updateTransaction.type,
                amount: updateTransaction.amount,
                category: updateTransaction.category,
                description: updateTransaction.description,
                date: updateTransaction.date
            }
        })

    } catch (error) {
        console.error('Server errors',error.message)
        return res.status(500).json({
            message: 'Internal server error'
        })
    }

}

const deleteTransactionById = async(req,res) => {
    try {
        const id = req.params.id;

        const deleteTransaction = await Transaction.findOneAndDelete({
            _id:id,
            user:req.user._id
        })

        if(!deleteTransaction){
            return res.status(404).json({
                message: 'Transaction not found'
            })
        }

        return res.status(200).json({
            message: 'transaction deleted successfully'
        })

    } catch (error) {
        console.error('Server errors',error.message)
        return res.status(500).json({
            message: 'Internal server error'
        })
    }
}


module.exports = {
    createTransaction,
    getTransactions,
    getTransactionById,
    updateTransactionById,
    deleteTransactionById
}
