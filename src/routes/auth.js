// Authentication routes: register, login, current user.
const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body } = require('express-validator');
const pool = require('../db');
const validate = require('../middleware/validate');
const requireAuth = require('../middleware/auth');

const router = express.Router();
const SALT_ROUNDS = 12;

// Default categories created for every new user
const DEFAULT_CATEGORIES = [
  ['Salary', 'income'],
  ['Freelance', 'income'],
  ['Food', 'expense'],
  ['Transport', 'expense'],
  ['Rent', 'expense'],
  ['Entertainment', 'expense'],
];

function createToken(user) {
  return jwt.sign({ id: user.id, email: user.email }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '1h',
  });
}

// POST /api/auth/register
router.post(
  '/register',
  [
    body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
    body('email').trim().isEmail().withMessage('A valid email is required').toLowerCase(),
    body('password')
      .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters')
      .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
      .matches(/\d/).withMessage('Password must contain a number'),
  ],
  validate,
  async (req, res, next) => {
    const { name, email, password } = req.body;
    const client = await pool.connect();
    try {
      const exists = await client.query('SELECT id FROM users WHERE email = $1', [email]);
      if (exists.rowCount > 0) {
        return res.status(409).json({ error: 'Email is already registered' });
      }

      const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

      // Transaction: the user and their default categories are created together
      await client.query('BEGIN');
      const result = await client.query(
        'INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email, created_at',
        [name, email, passwordHash]
      );
      const user = result.rows[0];
      for (const [catName, type] of DEFAULT_CATEGORIES) {
        await client.query(
          'INSERT INTO categories (user_id, name, type) VALUES ($1, $2, $3)',
          [user.id, catName, type]
        );
      }
      await client.query('COMMIT');

      return res.status(201).json({ user, token: createToken(user) });
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      return next(err);
    } finally {
      client.release();
    }
  }
);

// POST /api/auth/login
router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('A valid email is required').toLowerCase(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const { email, password } = req.body;
      const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
      const user = result.rows[0];

      // Same message for wrong email and wrong password (prevents user enumeration)
      const ok = user && (await bcrypt.compare(password, user.password_hash));
      if (!ok) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const safeUser = { id: user.id, name: user.name, email: user.email };
      return res.json({ user: safeUser, token: createToken(safeUser) });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/auth/me  (protected)
router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, email, created_at FROM users WHERE id = $1',
      [req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'User not found' });
    return res.json({ user: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
