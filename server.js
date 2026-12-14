// Entry point: loads environment variables and starts the HTTP server.
require('dotenv').config();

if (!process.env.JWT_SECRET || !process.env.DATABASE_URL) {
  console.error('Missing JWT_SECRET or DATABASE_URL environment variable. See .env.example');
  process.exit(1);
}

const app = require('./src/app');

// Render provides the PORT variable; locally we default to 3000
const PORT = process.env.PORT || 3000;

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`);
});
