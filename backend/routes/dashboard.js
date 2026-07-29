const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

router.get('/', authMiddleware, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const conn = await pool.getConnection();

    let dateFilter = '';
    const base = [req.userId];
    const withDate = [req.userId];

    if (startDate && endDate) {
      dateFilter = ' AND t.date BETWEEN ? AND ?';
      withDate.push(startDate, endDate);
    }

    // Transfer-like category names to exclude from all spending/income totals.
    // Matches both built-in "Fund Transfer" and user-created "Self Transfer" etc.
    const XFER = `c.name LIKE '%Transfer%'`;
    const NOT_XFER = `(c.name IS NULL OR c.name NOT LIKE '%Transfer%')`;

    // ── Main summary (exclude transfers from totals + fix IFNULL double-count)
    const [debitRow] = await conn.execute(
      `SELECT
         SUM(CASE WHEN t.transaction_type = 'debit'  AND ${NOT_XFER} THEN t.amount ELSE 0 END) AS totalSpend,
         SUM(CASE WHEN t.transaction_type = 'credit' AND ${NOT_XFER} THEN t.amount ELSE 0 END) AS totalReceived,
         SUM(CASE WHEN ${XFER} AND t.transaction_type = 'debit' THEN t.amount ELSE 0 END) AS totalTransfers,
         COUNT(CASE WHEN ${NOT_XFER} THEN 1 END)                                              AS transactionCount,
         COUNT(CASE WHEN t.category_id IS NOT NULL AND ${NOT_XFER} THEN 1 END)                AS categorized
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ?${dateFilter}`,
      withDate
    );

    // ── Spending by category (debits only, exclude all transfer categories)
    const [spendingByCategory] = await conn.execute(
      `SELECT c.name AS category, c.color, SUM(t.amount) AS amount
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ?${dateFilter}
         AND t.transaction_type = 'debit'
         AND ${NOT_XFER}
       GROUP BY t.category_id, c.name, c.color
       ORDER BY amount DESC`,
      withDate
    );

    // ── Daily trend — exclude transfers so only real spend/income shows
    const [dailyTrend] = await conn.execute(
      `SELECT
         DATE(t.date) AS date,
         SUM(CASE WHEN t.transaction_type = 'debit'  AND ${NOT_XFER} THEN t.amount ELSE 0 END) AS spent,
         SUM(CASE WHEN t.transaction_type = 'credit' AND ${NOT_XFER} THEN t.amount ELSE 0 END) AS received,
         COUNT(*) AS count
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ?${dateFilter}
       GROUP BY DATE(t.date)
       ORDER BY date ASC`,
      withDate
    );

    // ── Uncategorized count (within the selected period)
    const [uncatRow] = await conn.execute(
      `SELECT COUNT(*) AS count FROM transactions t WHERE t.user_id = ? AND t.category_id IS NULL${dateFilter}`,
      withDate
    );

    // ── 6-month monthly trend (always full 6 months, no date filter)
    const [sixMonthTrend] = await conn.execute(
      `SELECT
         DATE_FORMAT(t.date, '%Y-%m') AS month,
         DATE_FORMAT(t.date, '%b %y') AS label,
         SUM(CASE WHEN t.transaction_type = 'credit' AND ${NOT_XFER} THEN t.amount ELSE 0 END) AS income,
         SUM(CASE WHEN t.transaction_type = 'debit'  AND ${NOT_XFER} THEN t.amount ELSE 0 END) AS expense
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ? AND t.date >= DATE_SUB(CURDATE(), INTERVAL 6 MONTH)
       GROUP BY DATE_FORMAT(t.date, '%Y-%m'), DATE_FORMAT(t.date, '%b %y')
       ORDER BY month ASC`,
      [req.userId]
    );

    // ── Recent 7 transactions
    const [recentTxns] = await conn.execute(
      `SELECT t.id, t.date, t.description, t.amount,
              IFNULL(t.transaction_type,'debit') AS transaction_type,
              c.name AS category, c.color
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ?
       ORDER BY t.date DESC, t.id DESC
       LIMIT 7`,
      [req.userId]
    );

    // ── Spending stats (max txn, avg daily, count) — debits excluding transfers
    const [statsRow] = await conn.execute(
      `SELECT
         MAX(t.amount)                AS max_transaction,
         COUNT(*)                     AS total_count,
         COUNT(DISTINCT DATE(t.date)) AS active_days
       FROM transactions t
       LEFT JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = ?${dateFilter}
         AND t.transaction_type = 'debit'
         AND ${NOT_XFER}`,
      withDate
    );

    conn.release();

    const r          = debitRow[0] || {};
    const totalSpend = parseFloat(r.totalSpend    || 0);
    const totalRcvd  = parseFloat(r.totalReceived || 0);
    const totalXfer  = parseFloat(r.totalTransfers || 0);
    const txnCount   = r.transactionCount || 0;
    const catCount   = r.categorized      || 0;
    const catPct     = txnCount > 0 ? ((catCount / txnCount) * 100).toFixed(1) : 0;

    const activeDays = parseInt(statsRow[0]?.active_days) || 1;
    const savingsRate = totalRcvd > 0
      ? (((totalRcvd - totalSpend) / totalRcvd) * 100).toFixed(1)
      : '0.0';

    res.json({
      summary: {
        totalSpend:             totalSpend.toFixed(2),
        totalReceived:          totalRcvd.toFixed(2),
        totalTransfers:         totalXfer.toFixed(2),
        netPosition:            (totalRcvd - totalSpend).toFixed(2),
        transactionCount:       txnCount,
        categorizedPercentage:  catPct,
        uncategorizedCount:     uncatRow[0]?.count || 0,
        savingsRate,
      },
      spendingByCategory: spendingByCategory.map(item => ({
        category:   item.category || 'Uncategorized',
        color:      item.color    || '#94a3b8',
        amount:     parseFloat(item.amount || 0),
        percentage: totalSpend > 0
          ? parseFloat(((item.amount / totalSpend) * 100).toFixed(1))
          : 0,
      })),
      dailyTrend: dailyTrend.map(item => ({
        date:     item.date,
        spent:    parseFloat(item.spent    || 0),
        received: parseFloat(item.received || 0),
        count:    item.count,
      })),
      sixMonthTrend: sixMonthTrend.map(m => ({
        label:   m.label,
        income:  parseFloat(m.income  || 0),
        expense: parseFloat(m.expense || 0),
      })),
      recentTransactions: recentTxns.map(t => ({
        id:               t.id,
        date:             t.date,
        description:      t.description,
        amount:           parseFloat(t.amount || 0),
        transaction_type: t.transaction_type,
        category:         t.category || 'Uncategorized',
        color:            t.color    || '#94a3b8',
      })),
      stats: {
        maxTransaction: parseFloat(statsRow[0]?.max_transaction || 0).toFixed(2),
        avgDailySpend:  (totalSpend / activeDays).toFixed(2),
        totalCount:     parseInt(statsRow[0]?.total_count) || 0,
      },
    });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Failed to fetch dashboard data' });
  }
});

router.get('/uncategorized', authMiddleware, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [transactions] = await conn.execute(
      'SELECT * FROM transactions WHERE user_id = ? AND category_id IS NULL ORDER BY date DESC LIMIT 50',
      [req.userId]
    );
    conn.release();
    res.json({ count: transactions.length, transactions });
  } catch (error) {
    console.error('Uncategorized error:', error);
    res.status(500).json({ error: 'Failed to fetch uncategorized transactions' });
  }
});

module.exports = router;
