# Member 4: Analytics and Summary

## Files created

- `utils/analytics.js`: Pure transaction aggregations and strict user filtering.
- `utils/aiHelper.js`: Deterministic spending, savings, and adjacent-month observations; no external AI service.
- `services/summaryService.js`: Builds a summary from supplied transactions or loads them through an injected async adapter.
- `controllers/summaryController.js` and `routes/summaryRoutes.js`: Authenticated `GET /` handler and router factory, mounted at `/api/v1/analytics/summary`.
- `services/transactionProvider.js`: Member 2 transaction adapter that executes `Transaction.find({ user: userId })`.
- `tests/analytics.test.js`: Focused tests using Node's built-in test runner.
- `postman/FinEdge-Summary.postman_collection.json`: A bearer-token summary request.

## Transaction data contract

The analytics module does not import Mongoose or a transaction model. It expects an array of transaction objects with:

```js
{
  userId: 'stable-user-id', // or a value whose String() matches the authenticated ID
  type: 'income' | 'expense',
  amount: 12.34,            // finite, non-negative number
  category: 'Food',         // optional; missing/blank categories become "Uncategorized"
  date: '2024-02-15T12:00:00.000Z' // or a valid Date; invalid dates are excluded from monthly totals
}
```

Only valid `income` and `expense` transactions with numeric non-negative amounts contribute to money totals. Invalid amounts/types are ignored. A valid transaction amount/type counts toward lifetime totals even when its date is invalid; invalid dates are excluded from monthly aggregates. Money outputs are rounded to two decimal places. Monthly buckets use UTC calendar months. `buildSummary(transactions, userId)` filters by `userId` before calculating; a missing user ID is an error. Empty arrays produce zero totals and empty aggregates.

## Independent testing

Run `node --test` from the repository root. Tests exercise analytics, invalid/empty data handling, user isolation, monthly comparisons, and the asynchronous adapter without requiring MongoDB or third-party packages.

## Architecture

`app.js` mounts the factory router with the existing `protect` middleware and the transaction provider:

```text
GET /api/v1/analytics/summary
  -> authMiddleware sets req.user
  -> summaryRoutes protects the route
  -> summaryController obtains req.user._id or req.user.id
  -> transactionProvider executes Transaction.find({ user: userId })
  -> summaryService filters and calculates
  -> analytics + aiHelper return totals, categories, months, and insights
```

The database query is user-scoped, so another user's transactions are never requested. The analytics utility also supports both legacy `userId` fields and Member 2's `user` fields for compatibility and isolation tests.

## API

**Endpoint:** `GET /api/v1/analytics/summary`

**Authentication:** `Authorization: Bearer <JWT>`

Example response:

```json
{
  "totals": {
    "income": 5000,
    "expenses": 1250,
    "balance": 3750,
    "savingsPercentage": 75
  },
  "categoryExpenses": {
    "Food": 250,
    "Transport": 100
  },
  "monthlyTotals": [
    {
      "month": "2026-12",
      "income": 5000,
      "expenses": 1250,
      "balance": 3750
    }
  ],
  "insights": {
    "highestExpenseCategory": { "category": "Food", "amount": 250 },
    "spendingObservations": ["Expenses are within recorded income for the selected transactions.", "Food is the highest expense category at 250."],
    "savingsObservations": ["Available balance is 3750 (75% of income)."],
    "monthlyExpenseComparisons": []
  }
}
```

Empty user data returns zero totals, empty category/monthly objects, and a no-expenses insight.

## Integration requirements

- Member 2's `models/transactionModel.js` must expose `user`, `type`, `amount`, `category`, `description`, and `date`.
- `MONGO_URI` must point to the database.
- `JWT_SECRET` must match the secret used by login token generation.
- No user ID is accepted from query parameters or the request body.
- The existing user and transaction routes remain mounted at `/api/v1/users` and `/api/v1/transactions`.

## API / Postman

Import `postman/FinEdge-Summary.postman_collection.json`, set `baseUrl` (defaults to `http://localhost:5000`) and `token`, then send `GET {{baseUrl}}/api/v1/analytics/summary`.

## Running tests

```bash
npm test
node --test tests/analytics.test.js
```

The Jest suite mocks the transaction model and authentication middleware, so it does not require MongoDB. Live database and server startup require `MONGO_URI` and a running MongoDB instance.
