# Finance Tracker

A full-stack personal finance web application for recording income and expenses, organising them into categories and viewing monthly reports with charts.

**Live demo:** `https://<your-service>.onrender.com`

## Features
- Registration and login with bcrypt password hashing and JWT authentication
- Full CRUD for categories and transactions; each user only sees their own data
- Dashboard with totals and Chart.js charts (monthly bar chart, expense doughnut chart)
- Filtering by type, category and date range, and text search
- Responsive Bootstrap 5 interface with client-side validation
- Server-side validation, parameterised SQL, Helmet security headers, CORS policy, rate limiting and request size limits

## Technology
| Layer | Technology |
|---|---|
| Frontend | HTML5, Bootstrap 5, vanilla JavaScript, Chart.js |
| Backend | Node.js, Express |
| Database | PostgreSQL (`pg` driver, raw parameterised SQL) |
| Authentication | bcrypt, JSON Web Tokens |
| Hosting | Render (web service + managed PostgreSQL) |
| Testing | Node.js test runner, Supertest |

## Project structure
```
server.js              entry point (env check, starts HTTP server)
src/app.js             Express app: security middleware, routes, error handler
src/db.js              PostgreSQL connection pool
src/middleware/        auth.js (JWT check), validate.js (validation errors)
src/routes/            auth.js, categories.js, transactions.js
db/schema.sql          tables, constraints, indexes
db/init.js             creates the tables
public/                HTML pages, CSS and browser JavaScript
tests/api.test.js      automated API tests
docs/                  API docs, ER diagram, installation and user guides
render.yaml            Render deployment blueprint
```

## Quick start
```bash
npm install
cp .env.example .env      # then edit DATABASE_URL and JWT_SECRET
npm run db:init
npm run dev
```
See [docs/INSTALL.md](docs/INSTALL.md) for full instructions and deployment.

## Documentation
- [API documentation](docs/API.md)
- [Installation guide](docs/INSTALL.md)
- [User guide](docs/USER_GUIDE.md)
- [ER diagram](docs/er-diagram.png)
