const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const connection = await pool.getConnection();

    let dateFilter = '';
    let params = [req.userId];

    if (startDate && endDate) {
      dateFilter = ' AND t.date BETWEEN ? AND ?';
      params.push(startDate, endDate);
    }

    // Total spend and transaction count
    const [summary] = await connection.execute(
      `SELECT SUM(amount) as totalSpend, COUNT(*) as transactionCount, SUM(CASE WHEN category_id IS NOT NULL THEN 1 ELSE 0 END) as categorized
       FROM transactions t WHERE t.user_id = ?${dateFilter}`,
      params
    );

    // Spending by category
    const [spendingByCategory] = await connection.execute(
      `SELECT c.name as category, SUM(t.amount) as amount
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ?${dateFilter}
       GROUP BY t.category_id
       ORDER BY amount DESC`,
      params
    );

    // Daily trend
    const [dailyTrend] = await connection.execute(
      `SELECT DATE(date) as date, SUM(amount) as amount
       FROM transactions
       WHERE user_id = ?${dateFilter}
       GROUP BY DATE(date)
       ORDER BY date ASC`,
      params
    );

    // Uncategorized count
    const [uncategorized] = await connection.execute(
      `SELECT COUNT(*) as count FROM transactions WHERE user_id = ? AND category_id IS NULL`,
      [req.userId]
    );

    connection.release();

    const totalSpend = summary[0]?.totalSpend || 0;
    const transactionCount = summary[0]?.transactionCount || 0;
    const categorizedCount = summary[0]?.categorized || 0;
    const categorizedPercentage = transactionCount > 0 ? ((categorizedCount / transactionCount) * 100).toFixed(1) : 0;

    res.json({
      summary: {
        totalSpend: parseFloat(totalSpend).toFixed(2),
        averageDaily: transactionCount > 0 ? (totalSpend / 30).toFixed(2) : 0,
        transactionCount,
        categorizedPercentage,
        uncategorizedCount: uncategorized[0]?.count || 0
      },
      spendingByCategory: spendingByCategory.map(item => ({
        category: item.category || 'Uncategorized',
        amount: parseFloat(item.amount || 0).toFixed(2),
        percentage: ((item.amount / totalSpend) * 100).toFixed(1)
      })),
      dailyTrend: dailyTrend.map(item => ({
        date: item.date,
        amount: parseFloat(item.amount || 0).toFixed(2)
      }))
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

router.get('/uncategorized', authMiddleware, async (req, res) => {
  try {
    const connection = await pool.getConnection();
    const [transactions] = await connection.execute(
      'SELECT * FROM transactions WHERE user_id = ? AND category_id IS NULL ORDER BY date DESC LIMIT 50',
      [req.userId]
    );
    connection.release();

    res.json({
      count: transactions.length,
      transactions
    });
  } catch (error) {
    console.error('Uncategorized error:', error);
    res.status(500).json({ error: 'Failed to fetch uncategorized transactions' });
  }
});

module.exports = router;
