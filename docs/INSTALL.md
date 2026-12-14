# Installation Guide

## 1. Requirements

- Node.js 20 or newer (`node -v`)
- PostgreSQL 14 or newer (`psql --version`)
- Git

## 2. Run locally

```bash
# 1. Get the code
git clone https://github.com/<your-username>/finance-tracker.git
cd finance-tracker

# 2. Install dependencies
npm install

# 3. Create the database
sudo -u postgres createdb finance_tracker
# (optional) set a password for the postgres user
sudo -u postgres psql -c "ALTER USER postgres PASSWORD 'postgres';"

# 4. Create your environment file and edit the values
cp .env.example .env

# 5. Create the tables
npm run db:init

# 6. Start the server
npm run dev        # restarts automatically when files change
# or
npm start
```

Open http://localhost:3000 in the browser.

Generate a strong `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

## 3. Run the tests

The tests use the database in `DATABASE_URL`, create their own users and delete them afterwards.

```bash
npm test
```

## 4. Deploy to Render

1. Push the project to a GitHub repository (`.env` is ignored by Git and must never be committed).
2. On https://render.com create a **PostgreSQL** database. Copy its **Internal Database URL**.
3. Create a **Web Service** from the GitHub repository with:
   - Runtime: Node
   - Build command: `npm install`
   - Start command: `npm start`
   - Health check path: `/api/health`
4. In the Web Service → **Environment**, add:
   - `NODE_ENV` = `production`
   - `DATABASE_URL` = the Internal Database URL
   - `JWT_SECRET` = a long random string
   - `JWT_EXPIRES_IN` = `1h`
5. Create the tables once. In the Web Service → **Shell** run `npm run db:init`
   (or run it from your computer with the **External** Database URL in `.env`).
6. Open `https://<your-service>.onrender.com`.

Alternatively, `render.yaml` in the repository describes both services (Render → New → Blueprint).

Note: free Render services sleep after inactivity, so the first request can take up to a minute. Free Render databases also have an expiry date, so check it before the submission and demonstration dates.
