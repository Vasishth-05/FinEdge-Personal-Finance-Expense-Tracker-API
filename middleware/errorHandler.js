const {
    AppError,
    BadRequestError,
    ValidationError,
    NotFoundError,
    ConflictError
} = require('../utils/errors');

// Converts errors from Mongoose / Express into our own AppError classes
const normalizeError = (err) => {
    if (err instanceof AppError) return err;

    // Invalid ObjectId, e.g. /budgets/abc
    if (err.name === 'CastError') {
        return new BadRequestError(`Invalid ${err.path}: ${err.value}`);
    }

    // Mongoose schema validation failed
    if (err.name === 'ValidationError' && err.errors) {
        const details = Object.values(err.errors).map((e) => e.message);
        return new ValidationError(details);
    }

    // MongoDB unique index violation
    if (err.code === 11000) {
        const fields = Object.keys(err.keyValue || {}).join(', ');
        return new ConflictError(`Duplicate value for: ${fields}`);
    }

    // Body sent by the client is not valid JSON
    if (err.type === 'entity.parse.failed') {
        return new BadRequestError('Malformed JSON in request body');
    }

    // Anything else is a bug: log it and hide the details from the client
    console.error('Unexpected error:', err);
    return new AppError('Internal server error', 500);
};

// For any route that no router matched
const notFound = (req, res, next) => {
    next(new NotFoundError(`Route ${req.method} ${req.originalUrl} not found`));
};

// Global error handler. Express knows it is an error handler because it takes 4 arguments.
// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
    const error = normalizeError(err);

    const body = {
        success: false,
        message: error.message
    };

    if (error.details) body.errors = error.details;
    if (process.env.NODE_ENV === 'development') body.stack = err.stack;

    res.status(error.statusCode).json(body);
};

module.exports = { errorHandler, notFound };
