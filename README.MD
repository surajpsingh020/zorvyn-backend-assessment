# Finance Data Processing Backend

A RESTful API for managing financial records with role-based access control, built with Node.js, Express, TypeScript, and SQLite.

---

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Runtime | Node.js + TypeScript (strict) | Type safety across all layers; catches shape mismatches at compile time |
| Framework | Express | Minimal, well-understood; fits the scope without over-engineering |
| Database | `better-sqlite3` | Synchronous SQLite — zero connection overhead, WAL mode for concurrency, perfect for a self-contained backend |
| Auth | `jsonwebtoken` + `bcrypt` | Industry-standard JWT for stateless auth; bcrypt with 12 salt rounds for credential security |

---

## Project Structure

```
src/
├── config/
│   └── database.ts          # SQLite singleton, schema init, pragmas
├── controllers/
│   ├── auth.controller.ts
│   ├── record.controller.ts
│   └── dashboard.controller.ts
├── middleware/
│   ├── auth.ts              # JWT verification → req.user
│   ├── rbac.ts              # requireRoles() factory
│   └── errorHandler.ts      # Global error handler
├── routes/
│   └── api.ts               # All route declarations
├── services/
│   ├── auth.service.ts
│   ├── record.service.ts
│   └── dashboard.service.ts
├── types/
│   └── index.ts             # Enums, DB row interfaces, DTOs, Request augmentation
├── utils/
│   └── ApiError.ts          # Operational error class with static factories
└── server.ts                # Express entry point
```

---

## Setup & Installation

### Prerequisites
- Node.js >= 18
- npm >= 9

### Steps

```bash
# 1. Clone and install
git clone <repo-url>
cd finance-data-processing-backend
npm install

# 2. Configure environment
cp .env.example .env
# Edit .env — set JWT_SECRET and PORT

# 3. Run in development
npm run dev

# 4. Build for production
npm run build
npm start
```

### Environment Variables

| Variable | Required | Default | Description |
|---|---|---|---|
| `PORT` | No | `3000` | HTTP listen port |
| `JWT_SECRET` | **Yes** | — | Secret used to sign/verify JWTs |
| `JWT_EXPIRES_IN` | No | `8h` | Token expiry duration |

> The SQLite database file is auto-created at `data/finance.db` on first run. The directory is created if it does not exist.

---

## API Reference

All responses follow a strict envelope:

```jsonc
// Success
{ "success": true, "data": { ... } }

// Error
{ "success": false, "error": { "code": 400, "message": "..." } }
```

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | None | Register a new user |
| `POST` | `/api/auth/login` | None | Login and receive JWT |

**Register body:**
```json
{
  "username": "alice",
  "email": "alice@example.com",
  "password": "password123",
  "role": "analyst"
}
```

**Login body:**
```json
{
  "email": "alice@example.com",
  "password": "password123"
}
```

**Auth response `data`:**
```json
{
  "user": { "id": 1, "username": "alice", "email": "...", "role": "analyst", ... },
  "token": "<jwt>"
}
```

---

### Financial Records

Pass `Authorization: Bearer <token>` on all record endpoints.

| Method | Endpoint | Roles Allowed | Description |
|---|---|---|---|
| `POST` | `/api/records` | `admin` | Create a new record |
| `GET` | `/api/records` | `admin`, `analyst` | List records with filters & pagination |
| `PUT` | `/api/records/:id` | `admin`, `analyst`, `viewer` | Update a record |
| `DELETE` | `/api/records/:id` | `admin`, `analyst`, `viewer` | Delete a record |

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
| `type` | `income` \| `expense` | Filter by type |
| `category` | `string` | Filter by category (exact match) |
| `startDate` | `YYYY-MM-DD` | Filter records on or after this date |
| `endDate` | `YYYY-MM-DD` | Filter records on or before this date |
| `page` | `number` | Page number (default: 1) |
| `limit` | `number` | Records per page (default: 20, max: 100) |

**GET response `data`:**
```json
{
  "items": [ ... ],
  "total": 42,
  "page": 1,
  "limit": 20,
  "totalPages": 3
}
```

---

### Dashboard

| Method | Endpoint | Roles Allowed | Description |
|---|---|---|---|
| `GET` | `/api/dashboard/summary` | `admin`, `analyst`, `viewer` | Aggregated financial summary |

**Response `data`:**
```json
{
  "totalIncome": 15000,
  "totalExpenses": 6200,
  "netBalance": 8800,
  "recordCount": 24,
  "byCategory": {
    "Salary": 12000,
    "Freelance": 3000,
    "Rent": 4000,
    "Groceries": 2200
  }
}
```

---

## Role-Based Access Control

| Action | `admin` | `analyst` | `viewer` |
|---|:---:|:---:|:---:|
| Register users | ✅ | ✅ | ✅ |
| Create records | ✅ | ❌ | ❌ |
| Read **all** records | ✅ | ✅ | ❌ |
| Read **own** records | ✅ | ✅ | ✅ |
| Update **any** record | ✅ | ✅ | ❌ |
| Update **own** record | ✅ | ✅ | ✅ |
| Delete **any** record | ✅ | ✅ | ❌ |
| Delete **own** record | ✅ | ✅ | ✅ |
| Dashboard (all data) | ✅ | ✅ | ❌ |
| Dashboard (own data) | ✅ | ✅ | ✅ |

---

## Architecture Decisions & Tradeoffs

### Layered Architecture (Routes → Controllers → Services → Data)
Each layer has one responsibility. Controllers parse HTTP concerns (query params, body, req.user) and delegate business logic to services. Services hold all validation and query logic. This makes each layer independently testable and replaceable.

### Synchronous SQLite (`better-sqlite3`)
Chosen deliberately over async drivers. SQLite with WAL mode handles concurrent reads well. The synchronous API eliminates async complexity throughout the service layer without sacrificing throughput at this scale. Tradeoff: not suitable if the DB needs to move to a remote server — migrating to `pg` would require making all service methods `async`.

### Singleton DB Connection
The database module exports a single `Database` instance initialised at startup. This avoids repeated connection overhead and ensures schema migrations run exactly once. The `data/` directory is created programmatically so there is no manual setup step.

### JWT Stateless Auth
No session store is required. The JWT payload carries `sub` (user id), `role`, `email`, and `username` — everything middleware needs without a DB round-trip per request. Tradeoff: tokens cannot be invalidated before expiry without a denylist; acceptable for this scope.

### `ApiError` with Static Factories
Operational errors are thrown as `ApiError` instances with a numeric `statusCode`. The global error handler distinguishes them from unexpected errors and formats responses consistently. Non-operational errors (programmer mistakes) fall through to a generic 500 with no internal detail leaked to the client.

### Viewer Scoping at the Service Layer
Row-level access for `viewer` role is enforced inside the service, not in middleware, so the check is colocated with the query that actually touches data. This prevents a future developer from accidentally adding a route that bypasses a middleware-level check.

---

## Known Limitations & Future Improvements

- **No input validation library** — validation is manual. In production, `zod` schemas on DTOs would be cleaner and safer.
- **No refresh tokens** — JWT expiry is fixed. A refresh-token flow would improve UX.
- **No rate limiting** — `express-rate-limit` should be added before any public deployment.
- **No test suite** — unit tests for services and integration tests for routes are the natural next step.
- **Password reset flow** — not implemented; would require email delivery infrastructure.
- **`is_active` flag exists on users** — the column is in the schema but login does not yet check it. Implementing a "suspend user" admin endpoint is straightforward.