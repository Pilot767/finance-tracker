// Creates the tables by running db/schema.sql against DATABASE_URL.
// Usage: npm run db:init
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const pool = require('../src/db');

async function init() {
  const sql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await pool.query(sql);
  console.log('Database schema created successfully.');
  await pool.end();
}

init().catch((err) => {
  console.error('Failed to initialise database:', err.message);
  process.exit(1);
});
