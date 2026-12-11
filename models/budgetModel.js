const mongoose = require('mongoose');

const categoryLimitSchema = new mongoose.Schema({
    category: {
        type: String,
        required: true,
        trim: true,
        lowercase: true
    },
    limit: {
        type: Number,
        required: true,
        min: [0, 'Category limit cannot be negative']
    }
}, { _id: false });

const budgetSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    // One budget per calendar month, stored as "YYYY-MM"
    month: {
        type: String,
        required: [true, 'month is required'],
        match: [/^\d{4}-(0[1-9]|1[0-2])$/, 'month must be in YYYY-MM format']
    },
    // Monthly goal: the most the user plans to spend this month
    monthlyLimit: {
        type: Number,
        required: [true, 'monthlyLimit is required'],
        min: [0, 'monthlyLimit cannot be negative']
    },
    // How much the user wants to save (income - expenses) this month
    savingsTarget: {
        type: Number,
        default: 0,
        min: [0, 'savingsTarget cannot be negative']
    },
    // Optional per-category spending limits, e.g. [{ category: 'food', limit: 5000 }]
    categoryLimits: {
        type: [categoryLimitSchema],
        default: []
    }
}, { timestamps: true });

// A user can have only one budget for a given month
budgetSchema.index({ user: 1, month: 1 }, { unique: true });

const Budget = mongoose.model('Budget', budgetSchema);

module.exports = Budget;
