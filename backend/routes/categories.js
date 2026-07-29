const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

const PREDEFINED_CATEGORIES = [
  { name: 'Meals & Entertainment',  label: 'Meals',       color: '#f59e0b' },
  { name: 'Travel',                 label: 'Transport',   color: '#3b82f6' },
  { name: 'Shopping',               label: 'Shopping',    color: '#ec4899' },
  { name: 'Utilities',              label: 'Operations',  color: '#10b981' },
  { name: 'Healthcare',             label: 'Health',      color: '#ef4444' },
  { name: 'Office Supplies',        label: 'Business',    color: '#6366f1' },
  { name: 'Equipment',              label: 'Assets',      color: '#8b5cf6' },
  { name: 'Software/Subscriptions', label: 'Operations',  color: '#06b6d4' },
  { name: 'Marketing',              label: 'Marketing',   color: '#f97316' },
  { name: 'Salaries',               label: 'Payroll',     color: '#84cc16' },
  { name: 'Bank Fees',              label: 'Financial',   color: '#94a3b8' },
  { name: 'Client Reimbursements',  label: 'Receivables', color: '#ffd3b6' },
  // Special: inter-bank transfers are tagged here and excluded from spending totals
  { name: 'Fund Transfer',          label: 'Transfer',    color: '#cbd5e1' },
];

router.get('/', authMiddleware, async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [categories] = await connection.execute(
      'SELECT * FROM categories WHERE user_id = ? ORDER BY is_predefined DESC, name ASC',
      [req.userId]
    );
    connection.release();

    res.json(categories);
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ error: 'Failed to fetch categories' });
  }
});

router.get('/predefined', (req, res) => {
  res.json(PREDEFINED_CATEGORIES);
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { name, label, color } = req.body;

    if (!name) {
      return res.status(400).json({ error: 'Category name required' });
    }

    const connection = await pool.getConnection();
    const [result] = await connection.execute(
      'INSERT INTO categories (user_id, name, label, color, is_predefined) VALUES (?, ?, ?, ?, 0)',
      [req.userId, name, label || '', color || '#999999']
    );
    connection.release();

    res.status(201).json({
      id: result.insertId,
      name,
      label,
      color,
      isPredefined: false
    });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ error: 'Failed to create category' });
  }
});

router.post('/init-predefined', authMiddleware, async (req, res) => {
  try {
    const connection = await pool.getConnection();

    for (const cat of PREDEFINED_CATEGORIES) {
      const [existing] = await connection.execute(
        'SELECT id FROM categories WHERE user_id = ? AND name = ?',
        [req.userId, cat.name]
      );

      if (existing.length === 0) {
        await connection.execute(
          'INSERT INTO categories (user_id, name, label, color, is_predefined) VALUES (?, ?, ?, ?, 1)',
          [req.userId, cat.name, cat.label, cat.color]
        );
      }
    }

    connection.release();
    res.json({ success: true, message: 'Predefined categories initialized' });
  } catch (error) {
    console.error('Init categories error:', error);
    res.status(500).json({ error: 'Failed to initialize categories' });
  }
});

/* DELETE /api/categories/:id
   Uncategorizes all transactions that use this category, then deletes it. */
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();

    const [cats] = await connection.execute(
      'SELECT id, name, is_predefined FROM categories WHERE id = ? AND user_id = ?',
      [id, req.userId]
    );
    if (cats.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Category not found' });
    }

    // Count transactions that will lose their category
    const [wRows] = await connection.execute(
      'SELECT COUNT(*) AS cnt FROM withdrawals WHERE category_id = ? AND user_id = ?',
      [id, req.userId]
    );
    const [dRows] = await connection.execute(
      'SELECT COUNT(*) AS cnt FROM deposits WHERE category_id = ? AND user_id = ?',
      [id, req.userId]
    );
    const usedBy = wRows[0].cnt + dRows[0].cnt;

    // Uncategorize before deleting (FK constraint)
    await connection.execute(
      'UPDATE withdrawals SET category_id = NULL, is_categorized = 0, categorized_source = NULL WHERE category_id = ? AND user_id = ?',
      [id, req.userId]
    );
    await connection.execute(
      'UPDATE deposits SET category_id = NULL, is_categorized = 0, categorized_source = NULL WHERE category_id = ? AND user_id = ?',
      [id, req.userId]
    );
    // Remove any rules tied to this category
    await connection.execute(
      'DELETE FROM user_categorization_rules WHERE category_id = ? AND user_id = ?',
      [id, req.userId]
    );
    await connection.execute('DELETE FROM categories WHERE id = ? AND user_id = ?', [id, req.userId]);
    connection.release();

    res.json({ success: true, uncategorized: usedBy });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ error: 'Failed to delete category' });
  }
});

module.exports = router;
