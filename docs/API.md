# API Documentation

Base URL (local): `http://localhost:3000/api`
Base URL (production): `https://<your-app>.onrender.com/api`

All request and response bodies are JSON (`Content-Type: application/json`).
Protected endpoints need the header `Authorization: Bearer <token>`. The token is returned by `register` and `login` and expires after 1 hour.

## Common status codes

| Code | Meaning |
|---|---|
| 200 OK | Request succeeded |
| 201 Created | Resource created |
| 204 No Content | Resource deleted |
| 400 Bad Request | Validation failed (see `details`) or invalid JSON |
| 401 Unauthorized | Missing, invalid or expired token / wrong credentials |
| 404 Not Found | Resource does not exist or belongs to another user |
| 409 Conflict | Duplicate email or category, or category still in use |
| 413 Payload Too Large | Body larger than 10 kB |
| 429 Too Many Requests | Rate limit exceeded |
| 500 Internal Server Error | Unexpected server error (no details exposed) |

Validation error format:

```json
{ "error": "Validation failed", "details": [ { "field": "email", "message": "A valid email is required" } ] }
```

---

## Health

### `GET /api/health`
Public. Returns `200 { "status": "ok" }`. Used by Render's health check.

---

## Authentication

### `POST /api/auth/register`
Public. Creates a user and six default categories.

Request:
```json
{ "name": "Ali Valiyev", "email": "ali@example.com", "password": "Secret123" }
```
Rules: name 2–100 chars; valid email; password 8–72 chars with at least one letter and one number.

Response `201`:
```json
{ "user": { "id": 1, "name": "Ali Valiyev", "email": "ali@example.com", "created_at": "..." }, "token": "eyJhbGciOi..." }
```
Errors: `400` validation, `409` email already registered, `429` too many attempts.

### `POST /api/auth/login`
Public.

Request:
```json
{ "email": "ali@example.com", "password": "Secret123" }
```
Response `200`: `{ "user": {...}, "token": "..." }`
Errors: `400` validation, `401` invalid email or password, `429` too many attempts.

### `GET /api/auth/me`
Protected. Returns `200 { "user": { "id", "name", "email", "created_at" } }`.

---

## Categories (protected)

### `GET /api/categories`
Optional query: `type=income|expense`.
Response `200`:
```json
{ "categories": [ { "id": 3, "name": "Food", "type": "expense", "created_at": "...", "transaction_count": 4 } ] }
```

### `GET /api/categories/:id`
Response `200 { "category": {...} }`, or `404`.

### `POST /api/categories`
Request: `{ "name": "Books", "type": "expense" }`
Response `201 { "category": {...} }`. Errors: `400`, `409` duplicate.

### `PUT /api/categories/:id`
Request: `{ "name": "Study books", "type": "expense" }`
Response `200 { "category": {...} }`. Errors: `400`, `404`, `409`.

### `DELETE /api/categories/:id`
Response `204`. Errors: `404`, `409` if transactions still use the category.

---

## Transactions (protected)

### `GET /api/transactions`
Optional query parameters:

| Parameter | Example | Description |
|---|---|---|
| `type` | `expense` | `income` or `expense` |
| `category_id` | `3` | Filter by category |
| `from` | `2026-12-01` | Start date (inclusive) |
| `to` | `2026-12-31` | End date (inclusive) |
| `search` | `rent` | Case-insensitive text search in description |

Response `200`:
```json
{ "transactions": [ { "id": 7, "amount": 45, "description": "Bus card", "date": "2026-12-08",
  "category_id": 4, "category_name": "Transport", "type": "expense" } ] }
```

### `GET /api/transactions/summary`
Optional query: `from`, `to`.
Response `200`:
```json
{ "income": 5000, "expense": 765, "balance": 4235,
  "byCategory": [ { "name": "Rent", "type": "expense", "total": 600 } ],
  "byMonth": [ { "month": "2026-12", "income": 2500, "expense": 165 } ] }
```

### `GET /api/transactions/:id`
Response `200 { "transaction": {...} }`, or `404`.

### `POST /api/transactions`
Request:
```json
{ "category_id": 4, "amount": 45.00, "date": "2026-12-08", "description": "Bus card" }
```
Rules: `category_id` must belong to the user; `amount` > 0; `date` in `YYYY-MM-DD`; `description` optional, max 255 chars.
Response `201 { "transaction": {...} }`. Errors: `400`.

### `PUT /api/transactions/:id`
Same body as POST. Response `200`. Errors: `400`, `404`.

### `DELETE /api/transactions/:id`
Response `204`. Errors: `404`.
