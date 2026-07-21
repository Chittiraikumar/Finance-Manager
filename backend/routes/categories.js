const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

const PREDEFINED_CATEGORIES = [
  { name: 'Office Supplies', label: 'Business', color: '#FF6B6B' },
  { name: 'Travel', label: 'Business', color: '#4ECDC4' },
  { name: 'Meals & Entertainment', label: 'Meals', color: '#FFE66D' },
  { name: 'Equipment', label: 'Assets', color: '#95E1D3' },
  { name: 'Utilities', label: 'Operations', color: '#A8E6CF' },
  { name: 'Marketing', label: 'Marketing', color: '#FF8B94' },
  { name: 'Salaries', label: 'Payroll', color: '#B4A7D6' },
  { name: 'Bank Fees', label: 'Financial', color: '#808080' },
  { name: 'Client Reimbursements', label: 'Receivables', color: '#FFD3B6' },
  { name: 'Software/Subscriptions', label: 'Operations', color: '#FFAAA5' },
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

module.exports = router;
