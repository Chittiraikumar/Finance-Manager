const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const connection = await pool.getConnection();

    const [budgets] = await connection.execute(
      `SELECT b.*, c.name as categoryName
       FROM budgets b
       LEFT JOIN categories c ON b.category_id = c.id
       WHERE b.user_id = ?`,
      [req.userId]
    );

    // Get spending against budgets
    const budgetsWithSpending = [];
    for (const budget of budgets) {
      const [spending] = await connection.execute(
        `SELECT SUM(amount) as spent FROM transactions
         WHERE user_id = ? AND category_id = ? AND MONTH(date) = MONTH(CURDATE()) AND YEAR(date) = YEAR(CURDATE())`,
        [req.userId, budget.category_id]
      );

      const spent = spending[0]?.spent || 0;
      budgetsWithSpending.push({
        ...budget,
        spent: parseFloat(spent).toFixed(2),
        percentage: budget.limit_amount > 0 ? ((spent / budget.limit_amount) * 100).toFixed(1) : 0,
        alert: spent > (budget.limit_amount * (budget.alert_threshold / 100))
      });
    }

    connection.release();
    res.json(budgetsWithSpending);
  } catch (error) {
    console.error('Get budgets error:', error);
    res.status(500).json({ error: 'Failed to fetch budgets' });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { categoryId, limitAmount, period, alertThreshold } = req.body;

    if (!categoryId || !limitAmount) {
      return res.status(400).json({ error: 'Category and limit amount required' });
    }

    const connection = await pool.getConnection();
    const [result] = await connection.execute(
      'INSERT INTO budgets (user_id, category_id, limit_amount, period, alert_threshold) VALUES (?, ?, ?, ?, ?)',
      [req.userId, categoryId, limitAmount, period || 'monthly', alertThreshold || 80]
    );
    connection.release();

    res.status(201).json({
      id: result.insertId,
      categoryId,
      limitAmount,
      period,
      alertThreshold
    });
  } catch (error) {
    console.error('Create budget error:', error);
    res.status(500).json({ error: 'Failed to create budget' });
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { limitAmount, alertThreshold } = req.body;

    const connection = await pool.getConnection();
    await connection.execute(
      'UPDATE budgets SET limit_amount = ?, alert_threshold = ? WHERE id = ? AND user_id = ?',
      [limitAmount, alertThreshold, id, req.userId]
    );
    connection.release();

    res.json({ success: true });
  } catch (error) {
    console.error('Update budget error:', error);
    res.status(500).json({ error: 'Failed to update budget' });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();
    await connection.execute('DELETE FROM budgets WHERE id = ? AND user_id = ?', [id, req.userId]);
    connection.release();

    res.json({ success: true });
  } catch (error) {
    console.error('Delete budget error:', error);
    res.status(500).json({ error: 'Failed to delete budget' });
  }
});

module.exports = router;
