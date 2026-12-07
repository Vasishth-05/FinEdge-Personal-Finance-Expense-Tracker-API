# FinEdge – Personal Finance & Expense Tracker API

A RESTful backend for a personal finance tracker, built with **Node.js**, **Express 5** and **MongoDB (Mongoose)**.
Users can register and log in, record income and expenses, set monthly budgets and savings targets, and see how they are doing against those goals.

---

## Tech stack

| Purpose | Tool |
|---|---|
| Runtime / framework | Node.js, Express 5 |
| Database | MongoDB Atlas with Mongoose |
| Authentication | JWT (`jsonwebtoken`), password hashing with `bcrypt` |
| Configuration | Environment variables with `dotenv` |
| Testing | Jest and Supertest |
| Development | Nodemon |

---

## Getting started

```bash
# 1. Install dependencies
npm install

# 2. Create a .env file (see .env.example)
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/
PORT=3000
JWT_SECRET=<your-secret>

# 3. Start the server (auto-restarts on changes)
npm run dev

# 4. Run the tests
npm test
```

The server starts at `http://localhost:3000`.

---

## Project structure

The project follows MVC with a separate service layer:
**route → middleware → controller → service → model**.

```
├── server.js                 # Loads .env, connects to MongoDB, starts the server
├── app.js                    # Express app: middleware, routes, error handling
├── config/
│   └── db.config.js          # MongoDB connection
├── routes/                   # URL → controller mapping
│   ├── userRoute.js
│   └── budgetRoute.js
├── controllers/              # Read the request, call a service, send the response
│   ├── authController.js
│   └── budgetController.js
├── services/                 # Business logic (reusable, no req/res)
│   └── budgetService.js
├── models/                   # Mongoose schemas
│   ├── userModel.js
│   └── budgetModel.js
├── middleware/
│   ├── authMiddleware.js     # JWT check, sets req.user
│   ├── errorHandler.js       # Global error handler and 404 handler
│   ├── logger.js             # Request logging
│   └── validator.js          # Input validation
├── utils/
│   └── errors.js             # Custom error classes
└── tests/                    # Jest + Supertest tests
```

---

## Team modules

| Member | Module | Status |
|---|---|---|
| 1 | User APIs: registration, login, user routes | Done |
| 2 | Transaction APIs: income/expense CRUD | In progress |
| 3 | Middleware & Utils: error handling, validation, logging | Done (validation for transactions to be added) |
| 3 | Budget: monthly goal and savings target | Done |
| 4 | Analytics & documentation: summary logic, Postman collection | In progress |

---

## API reference

Base URL: `http://localhost:3000/api/v1`

Routes marked 🔒 need the header `Authorization: Bearer <token>` (the token comes from login).

### Users

| Method | Route | Description |
|---|---|---|
| POST | `/users/register` | Register a new user |
| POST | `/users/login` | Log in and receive a JWT |
| GET 🔒 | `/users/:id` | Get a user |
| PATCH 🔒 | `/users/:id` | Update a user |

### Budgets 🔒

A budget holds a user's **monthly spending goal** (`monthlyLimit`) and **savings target** (`savingsTarget`) for one month, plus optional per-category limits. Each user can have one budget per month, and can only see and change their own budgets.

| Method | Route | Description |
|---|---|---|
| POST | `/budgets` | Create a budget for a month |
| GET | `/budgets` | List all budgets (optional `?year=2026`) |
| GET | `/budgets/:month` | Get the budget for a month, e.g. `/budgets/2026-12` |
| GET | `/budgets/:month/progress` | Compare the budget with that month's transactions |
| PATCH | `/budgets/:id` | Update `monthlyLimit`, `savingsTarget` or `categoryLimits` |
| DELETE | `/budgets/:id` | Delete a budget |

**Create a budget:** `POST /budgets`

```json
{
  "month": "2026-12",
  "monthlyLimit": 30000,
  "savingsTarget": 10000,
  "categoryLimits": [
    { "category": "food", "limit": 8000 },
    { "category": "travel", "limit": 3000 }
  ]
}
```

Response `201 Created`:

```json
{
  "success": true,
  "message": "Budget created successfully",
  "budget": {
    "_id": "6b1684bd567f17e48ddb5534",
    "user": "6b1684bc567f17e48ddb5533",
    "month": "2026-12",
    "monthlyLimit": 30000,
    "savingsTarget": 10000,
    "categoryLimits": [{ "category": "food", "limit": 8000 }, { "category": "travel", "limit": 3000 }],
    "createdAt": "2026-12-07T10:04:45.302Z",
    "updatedAt": "2026-12-07T10:04:45.302Z"
  }
}
```

**Budget progress:** `GET /budgets/2026-12/progress`

Adds up the month's income and expenses from the transactions collection and compares them with the budget:

```json
{
  "success": true,
  "progress": {
    "month": "2026-12",
    "monthlyLimit": 30000,
    "savingsTarget": 10000,
    "totalIncome": 50000,
    "totalExpense": 24000,
    "remainingBudget": 6000,
    "budgetUsedPercent": 80,
    "isOverBudget": false,
    "actualSavings": 26000,
    "savingsProgressPercent": 260,
    "isSavingsTargetMet": true,
    "categoryBreakdown": [
      { "category": "food", "limit": 8000, "spent": 9000, "remaining": -1000, "usedPercent": 112.5, "isOverLimit": true }
    ]
  }
}
```

> This endpoint returns `501` until the Transaction module is merged. It expects transactions to have the fields `user`, `type` (`income` / `expense`), `category`, `amount` and `date`.

---

## Middleware and error handling

- **Logger** (`middleware/logger.js`) prints one line per request, for example
  `[2026-12-07T10:15:30.123Z] POST /api/v1/budgets 201 - 12.4ms`. It is silent during tests.
- **Validator** (`middleware/validator.js`) checks input before it reaches the controller: month format `YYYY-MM`, amounts must be numbers ≥ 0, no duplicate categories, valid MongoDB ids, and only allowed fields can be updated.
- **Custom error classes** (`utils/errors.js`): `AppError`, `BadRequestError`, `ValidationError`, `NotFoundError` and `ConflictError`. Services throw these instead of building responses.
- **Global error handler** (`middleware/errorHandler.js`) turns every error into the same JSON format. It also converts Mongoose errors (invalid id, schema validation, duplicate key) and malformed JSON into clear `4xx` responses. Unexpected errors are logged and returned as `500` without internal details.
- **Async errors:** Express 5 automatically forwards errors thrown in `async` handlers to the error handler, so controllers stay free of `try/catch`.

Error response format:

```json
{
  "success": false,
  "message": "Validation failed",
  "errors": ["month must be in YYYY-MM format, e.g. 2026-12"]
}
```

| Status | When |
|---|---|
| 400 | Invalid input, invalid id or malformed JSON |
| 401 | Missing or invalid token |
| 404 | Resource or route not found |
| 409 | Duplicate, e.g. a second budget for the same month |
| 500 | Unexpected server error |

---

## Tests

```bash
npm test
```

| File | What it covers |
|---|---|
| `tests/budget.routes.test.js` | Every budget endpoint: success cases, validation errors, 404/409 handling, malformed JSON, unknown routes |
| `tests/budgetService.test.js` | Progress calculations (over budget, savings, category limits, divide-by-zero), month date range, conflict and not-found errors |

The tests replace the database and the JWT check with mocks, so they run without MongoDB.

---

## Requirements checklist

| Requirement | Status |
|---|---|
| npm project, MVC folder structure | ✅ |
| `/health` route | ⏳ To do |
| User registration and login (JWT) | ✅ |
| Transaction CRUD | ⏳ In progress (Member 2) |
| Budget: monthly goal and savings target | ✅ |
| `/summary` endpoint | ⏳ In progress (Member 4) |
| async/await for database operations | ✅ |
| Global error-handling middleware | ✅ |
| Request logging middleware | ✅ |
| Input validation middleware | ✅ Budgets, ⏳ transactions |
| Modular routes, controllers and services | ✅ |
| Environment variables | ✅ |
| Custom error classes | ✅ |
| Tests for core endpoints | ✅ Budgets, ⏳ other modules |
| Bonus: JWT user session | ✅ |
| Bonus: data persistence (MongoDB) | ✅ |

---

## Troubleshooting

**`querySrv EBADRESP` when starting the server:** on some networks Node cannot resolve the `mongodb+srv://` address through the local DNS server, even though the cluster is reachable. Try a different network, or point Node at a public DNS server before connecting, for example `require('dns').setServers(['8.8.8.8'])` at the top of `server.js`.
