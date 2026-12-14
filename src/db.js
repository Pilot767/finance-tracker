// PostgreSQL connection pool.
// In production (Render) the database requires an SSL/TLS connection.
const { Pool } = require('pg');

const isProduction = process.env.NODE_ENV === 'production';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isProduction ? { rejectUnauthorized: false } : false,
  max: 10, // maximum number of open connections
});

module.exports = pool;
