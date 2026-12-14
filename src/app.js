// Express application: middleware, security configuration and routes.
// Kept separate from server.js so the app can be tested without opening a port.
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const requireAuth = require('./middleware/auth');
const authRoutes = require('./routes/auth');
const categoryRoutes = require('./routes/categories');
const transactionRoutes = require('./routes/transactions');

const app = express();

// Render (and most PaaS platforms) put a reverse proxy in front of the app.
// Trusting one proxy hop lets req.ip and rate limiting use the real client IP.
app.set('trust proxy', 1);

// 1. Security HTTP headers (CSP, HSTS, X-Content-Type-Options, X-Frame-Options...)
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        styleSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        fontSrc: ["'self'", 'https://cdn.jsdelivr.net'],
        imgSrc: ["'self'", 'data:'],
        connectSrc: ["'self'"],
      },
    },
  })
);

// 2. CORS: the frontend is served from the same origin, so only origins listed
// in CORS_ORIGIN (comma separated) are allowed for cross-origin requests.
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);
app.use(
  '/api',
  cors({
    origin: (origin, callback) => {
      // Same-origin requests and tools like Postman send no Origin header
      if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
      return callback(null, false);
    },
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// 3. Request logging (not during automated tests)
if (process.env.NODE_ENV !== 'test') app.use(morgan('combined'));

// 4. Request body size limit (protects against very large payloads)
app.use(express.json({ limit: '10kb' }));

// 5. Rate limiting: general API limit + stricter limit for login/register
const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-7', legacyHeaders: false });
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Too many attempts, please try again later' },
});
if (process.env.NODE_ENV !== 'test') {
  app.use('/api', apiLimiter);
  app.use('/api/auth', authLimiter);
}

// Health check (used by Render to know the service is up)
app.get('/api/health', (req, res) => res.json({ status: 'ok' }));

// API routes
app.use('/api/auth', authRoutes);
app.use('/api/categories', requireAuth, categoryRoutes);
app.use('/api/transactions', requireAuth, transactionRoutes);

// Unknown API route
app.use('/api', (req, res) => res.status(404).json({ error: 'Endpoint not found' }));

// Static frontend (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, '..', 'public')));

// Central error handler: never leaks stack traces to the client
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Request body too large' });
  if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err);
  return res.status(500).json({ error: 'Internal server error' });
});

module.exports = app;
