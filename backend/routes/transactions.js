const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const { startDate, endDate, categoryId, status, type, accountName,
            page = 1, limit = 50 } = req.query;

    const pageNum  = Math.max(1, parseInt(page)  || 1);
    const pageSize = Math.min(200, Math.max(1, parseInt(limit) || 50));
    const offset   = (pageNum - 1) * pageSize;

    let where  = 'WHERE t.user_id = ?';
    let params = [req.userId];

    if (startDate)                 { where += ' AND t.date >= ?';                     params.push(startDate); }
    if (endDate)                   { where += ' AND t.date <= ?';                     params.push(endDate); }
    if (categoryId)                { where += ' AND t.category_id = ?';               params.push(categoryId); }
    if (accountName)               { where += ' AND t.account_name = ?';              params.push(accountName); }
    if (status === 'uncategorized'){ where += ' AND t.category_id IS NULL'; }
    if (type === 'debit')          { where += ' AND t.transaction_type = "debit"'; }
    else if (type === 'credit')    { where += ' AND t.transaction_type = "credit"'; }

    const connection = await pool.getConnection();

    // Total count for pagination meta
    const [[{ total }]] = await connection.execute(
      `SELECT COUNT(*) AS total FROM transactions t ${where}`,
      params
    );

    const [transactions] = await connection.execute(
      `SELECT t.*, c.name as category, c.color as category_color
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       ${where}
       ORDER BY t.date DESC, t.id DESC
       LIMIT ? OFFSET ?`,
      [...params, pageSize, offset]
    );

    connection.release();

    res.json({
      transactions,
      pagination: {
        total,
        page:      pageNum,
        limit:     pageSize,
        pages:     Math.ceil(total / pageSize),
        hasMore:   offset + transactions.length < total,
      },
    });
  } catch (error) {
    console.error('Get transactions error:', error);
    res.status(500).json({ error: 'Failed to fetch transactions' });
  }
});

// Returns distinct account names for the current user (for bank filter dropdown)
router.get('/banks', authMiddleware, async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [rows] = await connection.execute(
      `SELECT DISTINCT account_name FROM (
         SELECT account_name FROM withdrawals WHERE user_id = ? AND account_name IS NOT NULL AND account_name != ''
         UNION
         SELECT account_name FROM deposits   WHERE user_id = ? AND account_name IS NOT NULL AND account_name != ''
       ) t ORDER BY account_name`,
      [req.userId, req.userId]
    );
    connection.release();
    res.json(rows.map(r => r.account_name));
  } catch (error) {
    console.error('Get banks error:', error);
    res.status(500).json({ error: 'Failed to fetch banks' });
  }
});

// Single-transaction categorize — requires entryType ('withdrawal' | 'deposit')
router.post('/:id/categorize', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { categoryId, entryType } = req.body;

    const table = entryType === 'deposit' ? 'deposits' : 'withdrawals';
    const connection = await pool.getConnection();

    const [existing] = await connection.execute(
      `SELECT id FROM ${table} WHERE id = ? AND user_id = ?`,
      [id, req.userId]
    );

    if (existing.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Transaction not found' });
    }

    await connection.execute(
      `UPDATE ${table} SET category_id = ?, is_categorized = ?, categorized_source = ? WHERE id = ?`,
      [categoryId || null, categoryId ? 1 : 0, categoryId ? 'manual' : null, id]
    );
    connection.release();
    res.json({ success: true });
  } catch (error) {
    console.error('Categorize error:', error);
    res.status(500).json({ error: 'Failed to categorize transaction' });
  }
});

// Bulk categorize — items: [{ id, entryType }]
router.post('/bulk-categorize', authMiddleware, async (req, res) => {
  try {
    const { items, categoryId } = req.body;

    if (!Array.isArray(items) || items.length === 0 || !categoryId) {
      return res.status(400).json({ error: 'Invalid request — send items:[{id,entryType}] and categoryId' });
    }

    const connection = await pool.getConnection();

    const withdrawalIds = items.filter(i => i.entryType !== 'deposit').map(i => i.id);
    const depositIds    = items.filter(i => i.entryType === 'deposit').map(i => i.id);

    if (withdrawalIds.length > 0) {
      const ph = withdrawalIds.map(() => '?').join(',');
      await connection.execute(
        `UPDATE withdrawals SET category_id = ?, is_categorized = 1, categorized_source = 'manual'
         WHERE id IN (${ph}) AND user_id = ?`,
        [...withdrawalIds, categoryId, req.userId]
      );
    }
    if (depositIds.length > 0) {
      const ph = depositIds.map(() => '?').join(',');
      await connection.execute(
        `UPDATE deposits SET category_id = ?, is_categorized = 1, categorized_source = 'manual'
         WHERE id IN (${ph}) AND user_id = ?`,
        [...depositIds, categoryId, req.userId]
      );
    }

    connection.release();
    res.json({ success: true, updated: items.length });
  } catch (error) {
    console.error('Bulk categorize error:', error);
    res.status(500).json({ error: 'Failed to categorize transactions' });
  }
});

// Edit transaction — entryType required since VIEW is not updatable
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { description, amount, categoryId, notes, entryType } = req.body;

    const table = entryType === 'deposit' ? 'deposits' : 'withdrawals';
    const connection = await pool.getConnection();

    const [existing] = await connection.execute(
      `SELECT id FROM ${table} WHERE id = ? AND user_id = ?`,
      [id, req.userId]
    );

    if (existing.length === 0) {
      connection.release();
      return res.status(404).json({ error: 'Transaction not found' });
    }

    await connection.execute(
      `UPDATE ${table} SET description = ?, amount = ?, category_id = ?, notes = ? WHERE id = ?`,
      [description, amount, categoryId || null, notes, id]
    );

    const [updated] = await connection.execute(`SELECT * FROM ${table} WHERE id = ?`, [id]);
    connection.release();

    res.json({ success: true, transaction: updated[0] });
  } catch (error) {
    console.error('Update transaction error:', error);
    res.status(500).json({ error: 'Failed to update transaction' });
  }
});

module.exports = router;
