// Category CRUD. Every query is filtered by user_id, so a user can only
// see and change their own categories (authorisation).
const express = require('express');
const { body, param, query } = require('express-validator');
const pool = require('../db');
const validate = require('../middleware/validate');

const router = express.Router();

const idRule = param('id').isInt({ min: 1 }).withMessage('id must be a positive integer').toInt();
const categoryRules = [
  body('name').trim().isLength({ min: 1, max: 50 }).withMessage('Name must be 1-50 characters'),
  body('type').isIn(['income', 'expense']).withMessage('Type must be income or expense'),
];

// GET /api/categories?type=expense
router.get(
  '/',
  [query('type').optional().isIn(['income', 'expense']).withMessage('Type must be income or expense')],
  validate,
  async (req, res, next) => {
    try {
      const params = [req.user.id];
      let sql = `SELECT c.id, c.name, c.type, c.created_at,
                        COUNT(t.id)::int AS transaction_count
                 FROM categories c
                 LEFT JOIN transactions t ON t.category_id = c.id
                 WHERE c.user_id = $1`;
      if (req.query.type) {
        params.push(req.query.type);
        sql += ` AND c.type = $${params.length}`;
      }
      sql += ' GROUP BY c.id ORDER BY c.type, c.name';
      const result = await pool.query(sql, params);
      return res.json({ categories: result.rows });
    } catch (err) {
      return next(err);
    }
  }
);

// GET /api/categories/:id
router.get('/:id', [idRule], validate, async (req, res, next) => {
  try {
    const result = await pool.query(
      'SELECT id, name, type, created_at FROM categories WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Category not found' });
    return res.json({ category: result.rows[0] });
  } catch (err) {
    return next(err);
  }
});

// POST /api/categories
router.post('/', categoryRules, validate, async (req, res, next) => {
  try {
    const { name, type } = req.body;
    const result = await pool.query(
      'INSERT INTO categories (user_id, name, type) VALUES ($1, $2, $3) RETURNING id, name, type, created_at',
      [req.user.id, name, type]
    );
    return res.status(201).json({ category: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'You already have a category with this name and type' });
    }
    return next(err);
  }
});

// PUT /api/categories/:id
router.put('/:id', [idRule, ...categoryRules], validate, async (req, res, next) => {
  try {
    const { name, type } = req.body;
    const result = await pool.query(
      `UPDATE categories SET name = $1, type = $2
       WHERE id = $3 AND user_id = $4
       RETURNING id, name, type, created_at`,
      [name, type, req.params.id, req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Category not found' });
    return res.json({ category: result.rows[0] });
  } catch (err) {
    if (err.code === '23505') {
      return res.status(409).json({ error: 'You already have a category with this name and type' });
    }
    return next(err);
  }
});

// DELETE /api/categories/:id
router.delete('/:id', [idRule], validate, async (req, res, next) => {
  try {
    const result = await pool.query(
      'DELETE FROM categories WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ error: 'Category not found' });
    return res.status(204).send();
  } catch (err) {
    if (err.code === '23503') {
      // foreign key violation: transactions still use this category
      return res.status(409).json({ error: 'Category has transactions. Delete or move them first.' });
    }
    return next(err);
  }
});

module.exports = router;
