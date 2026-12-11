// Logs one line per request: time, method, URL, status code and duration.
// Example: [2026-12-07T10:15:30.123Z] POST /api/v1/budgets 201 - 12.4ms
const logger = (req, res, next) => {
    if (process.env.NODE_ENV === 'test') return next(); // keep test output clean

    const start = process.hrtime.bigint();

    // 'finish' fires after the response is sent, so the status code is known
    res.on('finish', () => {
        const ms = Number(process.hrtime.bigint() - start) / 1e6;
        console.log(
            `[${new Date().toISOString()}] ${req.method} ${req.originalUrl} ${res.statusCode} - ${ms.toFixed(1)}ms`
        );
    });

    next();
};

module.exports = logger;
