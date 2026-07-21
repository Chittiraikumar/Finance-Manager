const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const { startDate, endDate, categoryId, status } = req.query;
    let query = 'SELECT t.*, c.name as category FROM transactions t LEFT JOIN categories c ON t.category_id = c.id WHERE t.user_id = ?';
    let params = [req.userId];

    if (startDate) {
      query += ' AND t.date >= ?';
      params.push(startDate);
    }
    if (endDate) {
      query += ' AND t.date <= ?';
      params.push(endDate);
    }
    if (categoryId) {
      query += ' AND t.category_id = ?';
      params.push(categoryId);
    }
    if (status === 'uncategorized') {
      query += ' AND t.category_id IS NULL';
    }

    query += ' ORDER BY t.date DESC LIMIT 500';

    const connection = await pool.getConnection();
    const [transactions] = await connection.execute(query, params);
    connection.release();

    res.json(transactions);
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { description, amount, categoryId, notes } = req.body;

    const connection = await pool.getConnection();
    const [existing] = await connection.execute('SELECT id FROM transactions WHERE id = ? AND user_id = ?', [id, req.userId]);

    if (existing.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Transaction not found' });
    }

    await connection.execute(
      'UPDATE transactions SET description = ?, amount = ?, category_id = ?, notes = ? WHERE id = ?',
      [description, amount, categoryId || null, notes, id]
    );

    const [updated] = await connection.execute('SELECT * FROM transactions WHERE id = ?', [id]);
    connection.release();

    res.json({ success: true, transaction: updated[0] });
  } catch (error) {
    console.error('Update transaction error:', error);
    res.status(500).json({ error: 'Failed to update transaction' });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const connection = await pool.getConnection();

    const [existing] = await connection.execute('SELECT id FROM transactions WHERE id = ? AND user_id = ?', [id, req.userId]);
    if (existing.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Transaction not found' });
    }

    await connection.execute('DELETE FROM transactions WHERE id = ?', [id]);
    connection.release();

    res.json({ success: true });
  } catch (error) {
    console.error('Delete transaction error:', error);
    res.status(500).json({ error: 'Failed to delete transaction' });
  }
});

router.post('/bulk-categorize', authMiddleware, async (req, res) => {
  try {
    const { transactionIds, categoryId } = req.body;

    if (!Array.isArray(transactionIds) || !categoryId) {
      return res.status(400).json({ error: 'Invalid request' });
    }

    const connection = await pool.getConnection();
    const placeholders = transactionIds.map(() => '?').join(',');

    await connection.execute(
      `UPDATE transactions SET category_id = ?, is_categorized = 1 WHERE id IN (${placeholders}) AND user_id = ?`,
      [...transactionIds, categoryId, req.userId]
    );

    connection.release();

    res.json({ success: true, updated: transactionIds.length });
  } catch (error) {
    console.error('Bulk categorize error:', error);
    res.status(500).json({ error: 'Failed to categorize transactions' });
  }
});

module.exports = router;
