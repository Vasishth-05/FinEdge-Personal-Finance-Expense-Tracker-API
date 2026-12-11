// Custom error classes.
// Services throw these; the global errorHandler turns them into JSON responses.

class AppError extends Error {
    constructor(message, statusCode = 500, details) {
        super(message);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        this.details = details;
        this.isOperational = true; // expected error, safe to show to the client
        Error.captureStackTrace(this, this.constructor);
    }
}

class BadRequestError extends AppError {
    constructor(message = 'Bad request', details) {
        super(message, 400, details);
    }
}

class ValidationError extends AppError {
    constructor(details = [], message = 'Validation failed') {
        super(message, 400, details);
    }
}

class NotFoundError extends AppError {
    constructor(message = 'Resource not found') {
        super(message, 404);
    }
}

class ConflictError extends AppError {
    constructor(message = 'Resource already exists') {
        super(message, 409);
    }
}

module.exports = {
    AppError,
    BadRequestError,
    ValidationError,
    NotFoundError,
    ConflictError
};
