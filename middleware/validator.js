const mongoose = require('mongoose');
const { ValidationError, BadRequestError } = require('../utils/errors');

// "YYYY-MM", month 01 to 12
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

// ---------- small reusable checks ----------

const isNonNegativeNumber = (value) =>
    typeof value === 'number' && Number.isFinite(value) && value >= 0;

const isNonEmptyString = (value) =>
    typeof value === 'string' && value.trim().length > 0;

const checkAmount = (errors, body, field, { required }) => {
    if (body[field] === undefined) {
        if (required) errors.push(`${field} is required`);
        return;
    }
    if (!isNonNegativeNumber(body[field])) {
        errors.push(`${field} must be a number greater than or equal to 0`);
    }
};

const checkCategoryLimits = (errors, categoryLimits) => {
    if (categoryLimits === undefined) return;

    if (!Array.isArray(categoryLimits)) {
        errors.push('categoryLimits must be an array');
        return;
    }

    const seen = new Set();
    categoryLimits.forEach((item, i) => {
        if (!item || !isNonEmptyString(item.category)) {
            errors.push(`categoryLimits[${i}].category is required`);
            return;
        }
        if (!isNonNegativeNumber(item.limit)) {
            errors.push(`categoryLimits[${i}].limit must be a number greater than or equal to 0`);
        }
        const key = item.category.trim().toLowerCase();
        if (seen.has(key)) {
            errors.push(`categoryLimits has duplicate category: ${key}`);
        }
        seen.add(key);
    });
};

// ---------- route param validators ----------

const validateObjectIdParam = (paramName = 'id') => (req, res, next) => {
    if (!mongoose.Types.ObjectId.isValid(req.params[paramName])) {
        return next(new BadRequestError(`Invalid ${paramName}: ${req.params[paramName]}`));
    }
    next();
};

const validateMonthParam = (req, res, next) => {
    if (!MONTH_REGEX.test(req.params.month)) {
        return next(new BadRequestError('month must be in YYYY-MM format, e.g. 2026-12'));
    }
    next();
};

// ---------- budget body validators ----------

// POST /budgets
const validateBudget = (req, res, next) => {
    const body = req.body || {};
    const errors = [];

    if (body.month === undefined) {
        errors.push('month is required');
    } else if (typeof body.month !== 'string' || !MONTH_REGEX.test(body.month)) {
        errors.push('month must be in YYYY-MM format, e.g. 2026-12');
    }

    checkAmount(errors, body, 'monthlyLimit', { required: true });
    checkAmount(errors, body, 'savingsTarget', { required: false });
    checkCategoryLimits(errors, body.categoryLimits);

    if (errors.length) return next(new ValidationError(errors));
    next();
};

// PATCH /budgets/:id (every field optional, but at least one is needed)
const BUDGET_UPDATABLE_FIELDS = ['monthlyLimit', 'savingsTarget', 'categoryLimits'];

const validateBudgetUpdate = (req, res, next) => {
    const body = req.body || {};
    const errors = [];

    const unknown = Object.keys(body).filter((key) => !BUDGET_UPDATABLE_FIELDS.includes(key));
    if (unknown.length) {
        errors.push(`These fields cannot be updated: ${unknown.join(', ')}`);
    }

    if (!BUDGET_UPDATABLE_FIELDS.some((field) => body[field] !== undefined)) {
        errors.push(`Provide at least one of: ${BUDGET_UPDATABLE_FIELDS.join(', ')}`);
    }

    checkAmount(errors, body, 'monthlyLimit', { required: false });
    checkAmount(errors, body, 'savingsTarget', { required: false });
    checkCategoryLimits(errors, body.categoryLimits);

    if (errors.length) return next(new ValidationError(errors));
    next();
};

module.exports = {
    MONTH_REGEX,
    validateObjectIdParam,
    validateMonthParam,
    validateBudget,
    validateBudgetUpdate,
    BUDGET_UPDATABLE_FIELDS
};
