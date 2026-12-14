// Transaction CRUD + summary for the dashboard.
// All SQL uses parameterised queries ($1, $2 ...) to prevent SQL injection.
const express = require('express');
const { body, param, query } = require('express-validator');
const pool = require('../db');
const validate = require('../middleware/validate');

const router = express.Router();

const idRule = param('id').isInt({ min: 1 }).withMessage('id must be a positive integer').toInt();
const transactionRules = [
  body('category_id').isInt({ min: 1 }).withMessage('category_id must be a positive integer').toInt(),
  body('amount').isFloat({ gt: 0, max: 9999999999 }).withMessage('Amount must be a positive number').toFloat(),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 255 })
    .withMessage('Description must be at most 255 characters'),
  body('date').isISO8601({ strict: true }).withMessage('Date must be in YYYY-MM-DD format'),
];

// Checks that the category exists AND belongs to the current user
async function ownsCategory(userId, categoryId) {
  const r = await pool.query('SELECT id FROM categories WHERE id = $1 AND user_id = $2', [categoryId, userId]);
  return r.rowCount > 0;
}

// GET /api/transactions/summary?from=YYYY-MM-DD&to=YYYY-MM-DD
// (declared before /:id so "summary" is not treated as an id)
router.get(
  '/summary',
  [
    query('from').optional().isISO8601().withMessage('from must be a date'),
    query('to').optional().isISO8601().withMessage('to must be a date'),
  ],
  validate,
  async (req, res, next) => {
    try {
      const params = [req.user.id];
      let where = 't.user_id = $1';
      if (req.query.from) { params.push(req.query.from); where += ` AND t.date >= $${params.length}`; }
      if (req.query.to)   { params.push(req.query.to);   where += ` AND t.date <= $${params.length}`; }

      const totals = await pool.query(
        `SELECT
           COALESCE(SUM(CASE WHEN c.type = 'income'  THEN t.amount END), 0)::float AS income,
           COALESCE(SUM(CASE WHEN c.type = 'expense' THEN t.amount END), 0)::float AS expense
         FROM transactions t JOIN categories c ON c.id = t.category_id
         WHERE ${where}`,
        params
      );
      const byCategory = await pool.query(
        `SELECT c.name, c.type, SUM(t.amount)::float AS total
         FROM transactions t JOIN categories c ON c.id = t.category_id
         WHERE ${where}
         GROUP BY c.name, c.type ORDER BY total DESC`,
        params
      );
      const byMonth = await pool.query(
        `SELECT TO_CHAR(DATE_TRUNC('month', t.date), 'YYYY-MM') AS month,
                COALESCE(SUM(CASE WHEN c.type = 'income'  THEN t.amount END), 0)::float AS income,
                COALESCE(SUM(CASE WHEN c.type = 'expense' THEN t.amount END), 0)::float AS expense
         FROM transactions t JOIN categories c ON c.id = t.category_id
         WHERE ${where}
         GROUP BY 1 ORDER BY 1`,
        params
      );

      const { income, expense } = totals.rows[0];
      return res.json({
        income,
        expense,
        balance: Number((income - expense).toFixed(2)),
        byCategory: byCategory.rows,
        byMonth: byMonth.rows,
      });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/transactions?type=&category_id=&from=&to=&search=
router.get(
  '/',
  [
    query('type').optional().isIn(['income', 'expense']).withMessage('Type must be income or expense'),
    query('category_id').optional().isInt({ min: 1 }).toInt(),
    query('from').optional().isISO8601().withMessage('from must be a date'),
    query('to').optional().isISO8601().withMessage('to must be a date'),
    query('search').optional().trim().isLength({ max: 100 }),
  ],
  validate,
  async (req, res, next) => {
    try {
      const params = [req.user.id];
      let sql = `SELECT t.id, t.amount::float AS amount, t.description,
                        TO_CHAR(t.date, 'YYYY-MM-DD') AS date,
                        t.category_id, c.name AS category_name, c.type
                 FROM transactions t
                 JOIN categories c ON c.id = t.category_id
                 WHERE t.user_id = $1`;
      const add = (clause, value) => { params.push(value); sql += ` AND ${clause} $${params.length}`; };

      if (req.query.type) add('c.type =', req.query.type);
      if (req.query.category_id) add('t.category_id =', req.query.category_id);
      if (req.query.from) add('t.date >=', req.query.from);
      if (req.query.to) add('t.date <=', req.query.to);
      if (req.query.search) add('t.description ILIKE', `%${req.query.search}%`);

      sql += ' ORDER BY t.date DESC, t.id DESC';
      const result = await pool.query(sql, params);
      return res.json({ transactions: result.rows });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/transactions/:id
router.get('/:id', [idRule], validate, async (req, res, next) => {
  try {
    const result = await pool.query(
      `SELECT t.id, t.amount::float AS amount, t.description, TO_CHAR(t.date, 'YYYY-MM-DD') AS date,
              t.category_id, c.name AS category_name, c.type
       FROM transactions t JOIN categories c ON c.id = t.category_id
       WHERE t.id = $1 AND t.user_id = $2`,
      [req.params.id, req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Transaction not found' });
    return res.json({ transaction: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/transactions
router.post('/', transactionRules, validate, async (req, res, next) => {
  try {
    const { category_id, amount, description, date } = req.body;
    if (!(await ownsCategory(req.user.id, category_id))) {
      return res.status(400).json({ error: 'Invalid category' });
    }
    const result = await pool.query(
      `INSERT INTO transactions (user_id, category_id, amount, description, date)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id, category_id, amount::float AS amount, description, TO_CHAR(date, 'YYYY-MM-DD') AS date`,
      [req.user.id, category_id, amount, description || null, date]
    );
    return res.status(201).json({ transaction: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// PUT /api/transactions/:id
router.put('/:id', [idRule, ...transactionRules], validate, async (req, res, next) => {
  try {
    const { category_id, amount, description, date } = req.body;
    if (!(await ownsCategory(req.user.id, category_id))) {
      return res.status(400).json({ error: 'Invalid category' });
    }
    const result = await pool.query(
      `UPDATE transactions
       SET category_id = $1, amount = $2, description = $3, date = $4
       WHERE id = $5 AND user_id = $6
       RETURNING id, category_id, amount::float AS amount, description, TO_CHAR(date, 'YYYY-MM-DD') AS date`,
      [category_id, amount, description || null, date, req.params.id, req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Transaction not found' });
    return res.json({ transaction: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// DELETE /api/transactions/:id
router.delete('/:id', [idRule], validate, async (req, res, next) => {
  try {
    const result = await pool.query(
      'DELETE FROM transactions WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Transaction not found' });
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
