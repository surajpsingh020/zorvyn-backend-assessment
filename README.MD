# Zorvyn Backend — Finance Data Processing API

A RESTful backend API for managing financial records with JWT authentication and role-based access control, built with Node.js, Express, and TypeScript.

---

## Tech Stack

| Technology | Version | Purpose |
|---|---|---|
| Node.js + TypeScript | strict mode | Runtime + type safety across all layers |
| Express | ^4.18 | HTTP framework |
| better-sqlite3 | ^9.4 | Embedded SQLite database (synchronous) |
| jsonwebtoken | ^9.0 | Stateless JWT authentication |
| bcrypt | ^5.1 | Password hashing |

---

## Project Structure

```
src/
├── controllers/
│   ├── auth.controller.ts        # Register & login handlers
│   ├── record.controller.ts      # CRUD handlers for financial records
│   └── dashboard.controller.ts   # Aggregation summary handler
├── middleware/
│   ├── auth.ts                   # JWT verification → attaches req.user
│   ├── errorHandler.ts           # Global error handler (ApiError + fallback 500)
│   └── rbac.ts                   # requireRoles() factory middleware
├── routes/
│   └── api.ts                    # All route declarations with middleware chains
├── services/
│   ├── auth.service.ts           # registerUser, loginUser (bcrypt + JWT)
│   ├── record.service.ts         # createRecord, getRecords, updateRecord, deleteRecord
│   └── dashboard.service.ts      # getSummary with role-scoped aggregation
├── types/
│   └── index.ts                  # Enums, DB row interfaces, DTOs, AuthenticatedRequest
├── utils/
│   └── ApiError.ts               # Operational error class with static factories
└── server.ts                     # Express app entry point
data/
└── finance.db                    # SQLite database (auto-created on first run)
.env                              # Environment variables
```

---

## Setup

### Prerequisites
- Node.js >= 18
- npm >= 9

### Installation

```bash
git clone https://github.com/surajpsingh020/zorvyn-backend-assessment.git
cd zorvyn-backend-assessment
npm install
```

### Environment Variables

Create a `.env` file in the root:

```env
PORT=3000
JWT_SECRET=your_secret_key_here
JWT_EXPIRES_IN=24h
BCRYPT_SALT_ROUNDS=10
```

### Run

```bash
# Development
npm run dev

# Production build
npm run build
npm start
```

The SQLite database file is created automatically at `data/finance.db` on first run.

---

## API Reference

All responses use a consistent envelope:

```json
{ "success": true, "data": { ... } }
{ "success": false, "error": { "code": 400, "message": "..." } }
```

All protected routes require: `Authorization: Bearer <token>`

### Auth Routes

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/auth/register` | None | Register a new user |
| POST | `/api/auth/login` | None | Login, receive JWT |

**Register:**
```json
{
  "username": "alice",
  "email": "alice@example.com",
  "password": "password123",
  "role": "analyst"
}
```

**Login:**
```json
{
  "email": "alice@example.com",
  "password": "password123"
}
```

**Response:**
```json
{
  "success": true,
  "data": {
    "token": "<jwt>",
    "user": { "id": 1, "username": "alice", "role": "analyst" }
  }
}
```

---

### Financial Records

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| POST | `/api/records` | `admin` | Create a record |
| GET | `/api/records` | `admin`, `analyst`, `viewer` | List records (filtered + paginated) |
| PUT | `/api/records/:id` | `admin`, `analyst`, `viewer` | Update a record |
| DELETE | `/api/records/:id` | `admin`, `analyst`, `viewer` | Delete a record |

**Create / Update body:**
```json
{
  "amount": 5000,
  "type": "income",
  "category": "Salary",
  "date": "2024-06-01",
  "notes": "June paycheck"
}
```

**GET query parameters:**

| Param | Type | Description |
|---|---|---|
| `type` | `income` \| `expense` | Filter by transaction type |
| `category` | string | Filter by category (exact match) |
| `startDate` | `YYYY-MM-DD` | Records on or after date |
| `endDate` | `YYYY-MM-DD` | Records on or before date |
| `page` | number | Page number (default: 1) |
| `limit` | number | Per page (default: 20, max: 100) |

**GET response:**
```json
{
  "success": true,
  "data": {
    "items": [ ... ],
    "total": 42,
    "page": 1,
    "limit": 20,
    "totalPages": 3
  }
}
```

---

### Dashboard

| Method | Endpoint | Allowed Roles | Description |
|---|---|---|---|
| GET | `/api/dashboard/summary` | `admin`, `analyst`, `viewer` | Financial summary |

**Response:**
```json
{
  "success": true,
  "data": {
    "totalIncome": 15000,
    "totalExpenses": 6200,
    "netBalance": 8800,
    "recordCount": 24,
    "byCategory": {
      "Salary": 12000,
      "Rent": 4000,
      "Groceries": 2200
    }
  }
}
```

---

## Role-Based Access Control

| Action | admin | analyst | viewer |
|---|:---:|:---:|:---:|
| Create records | ✅ | ❌ | ❌ |
| Read all records | ✅ | ✅ | ❌ |
| Read own records | ✅ | ✅ | ✅ |
| Update any record | ✅ | ✅ | ❌ |
| Update own record | ✅ | ✅ | ✅ |
| Delete any record | ✅ | ✅ | ❌ |
| Delete own record | ✅ | ✅ | ✅ |
| Dashboard (all data) | ✅ | ✅ | ❌ |
| Dashboard (own data) | ✅ | ✅ | ✅ |

Row-level ownership checks are enforced inside the service layer, not just at the route level.

---

## Architecture Decisions & Tradeoffs

### Layered Architecture
Routes → Controllers → Services → Data. Each layer has exactly one responsibility. Controllers handle HTTP parsing; services own all business logic and DB access. This makes each layer independently testable and replaceable.

### better-sqlite3 (Synchronous SQLite)
Chosen over async ORMs for simplicity and zero connection overhead. WAL mode enables concurrent reads. The synchronous API removes async complexity from every service method. Tradeoff: cannot point to a remote DB — migrating to PostgreSQL would require async rewrites throughout.

### Stateless JWT Auth
No session store required. The JWT payload carries `sub`, `role`, `email`, and `username` so middleware can authorise every request without a DB round-trip. Tradeoff: tokens cannot be revoked before expiry without a denylist.

### ApiError Class with Static Factories
Operational errors are thrown as `ApiError` instances carrying a `statusCode`. The global error handler formats them consistently. Unexpected errors fall back to a generic 500, ensuring no internal detail is leaked to clients.

### RBAC in Two Places
`requireRoles()` middleware blocks unauthorised roles at the route level. Service methods additionally enforce row-level ownership for `viewer` operations. This is intentional defense-in-depth — a future developer cannot accidentally add a route that skips the ownership check.

---

## Known Limitations

- No input validation library — validation is manual per-field; Zod schemas would be cleaner
- No rate limiting — `express-rate-limit` needed before any public deployment
- No test suite — unit tests for services and integration tests for routes are the next step
- `is_active` column exists on `users` but login does not yet check it — suspend-user feature is scaffolded, not wired
- No refresh token flow — token expiry is fixed at the `JWT_EXPIRES_IN` env value
