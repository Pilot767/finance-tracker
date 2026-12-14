-- Personal Finance Tracker - database schema (PostgreSQL)
-- Three related tables in Third Normal Form (3NF):
--   users 1 --- N categories
--   users 1 --- N transactions
--   categories 1 --- N transactions

CREATE TABLE IF NOT EXISTS users (
    id            SERIAL PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    email         VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    created_at    TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
    id         SERIAL PRIMARY KEY,
    user_id    INTEGER      NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    name       VARCHAR(50)  NOT NULL,
    type       VARCHAR(10)  NOT NULL CHECK (type IN ('income', 'expense')),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    -- one user cannot have two categories with the same name and type
    CONSTRAINT uq_category_per_user UNIQUE (user_id, name, type)
);

CREATE TABLE IF NOT EXISTS transactions (
    id          SERIAL PRIMARY KEY,
    user_id     INTEGER       NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    -- RESTRICT: a category that still has transactions cannot be deleted
    category_id INTEGER       NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    amount      NUMERIC(12,2) NOT NULL CHECK (amount > 0),
    description VARCHAR(255),
    date        DATE          NOT NULL DEFAULT CURRENT_DATE,
    created_at  TIMESTAMPTZ   NOT NULL DEFAULT NOW()
);

-- Indexes for the most common queries (list a user's transactions by date)
CREATE INDEX IF NOT EXISTS idx_transactions_user_date ON transactions (user_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_categories_user        ON categories  (user_id);
