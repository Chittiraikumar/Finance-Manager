const express = require('express');
const bcrypt = require('bcryptjs');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');
const categorizer = require('../controllers/categorizer');

const router = express.Router();

/* POST /api/admin/reset
   Body: { password: string, scope: { transactions, categories, rules, budgets, uploadHistory } }
   All scope flags are booleans; at least one must be true.
   Password is verified against the stored hash before any deletion occurs. */
router.post('/reset', authMiddleware, async (req, res) => {
  try {
    const { password, scope = {} } = req.body;

    if (!password) {
      return res.status(400).json({ error: 'Password is required to confirm reset' });
    }

    const noneSelected = !scope.transactions && !scope.categories &&
                         !scope.rules && !scope.budgets && !scope.uploadHistory;
    if (noneSelected) {
      return res.status(400).json({ error: 'Select at least one data type to delete' });
    }

    const conn = await pool.getConnection();

    // 1 — Verify password
    const [users] = await conn.execute(
      'SELECT password_hash FROM users WHERE id = ?', [req.userId]
    );
    if (!users.length) { conn.release(); return res.status(401).json({ error: 'User not found' }); }
    const valid = await bcrypt.compare(password, users[0].password_hash);
    if (!valid) { conn.release(); return res.status(401).json({ error: 'Incorrect password' }); }

    // 2 — If deleting categories but keeping transactions, uncategorize first (avoids orphaned FK)
    if (scope.categories && !scope.transactions) {
      await conn.execute(
        'UPDATE withdrawals SET category_id = NULL, is_categorized = 0, categorized_source = NULL WHERE user_id = ?',
        [req.userId]
      );
      await conn.execute(
        'UPDATE deposits SET category_id = NULL, is_categorized = 0, categorized_source = NULL WHERE user_id = ?',
        [req.userId]
      );
    }

    // 3 — Selective deletes
    const deleted = [];

    if (scope.transactions) {
      await conn.execute('DELETE FROM withdrawals WHERE user_id = ?', [req.userId]);
      await conn.execute('DELETE FROM deposits WHERE user_id = ?', [req.userId]);
      deleted.push('transactions');
    }
    if (scope.categories) {
      // Rules reference categories — delete rules first
      await conn.execute('DELETE FROM user_categorization_rules WHERE user_id = ?', [req.userId]);
      await conn.execute('DELETE FROM categories WHERE user_id = ?', [req.userId]);
      deleted.push('categories', 'rules');
    } else if (scope.rules) {
      await conn.execute('DELETE FROM user_categorization_rules WHERE user_id = ?', [req.userId]);
      deleted.push('rules');
    }
    if (scope.budgets) {
      await conn.execute('DELETE FROM budgets WHERE user_id = ?', [req.userId]);
      deleted.push('budgets');
    }
    if (scope.uploadHistory) {
      await conn.execute('DELETE FROM file_uploads WHERE user_id = ?', [req.userId]);
      deleted.push('upload history');
    }

    conn.release();
    res.json({ success: true, deleted });
  } catch (error) {
    console.error('Reset error:', error);
    res.status(500).json({ error: 'Reset failed' });
  }
});

/**
 * POST /api/admin/auto-categorize
 * body: { scope: 'uncategorized' | 'all' | 'auto_only' | 'manual_only' }
 *
 * Reads from the `transactions` VIEW (UNION ALL of withdrawals + deposits).
 * Writes are routed to the correct physical table via entry_type.
 */
router.post('/auto-categorize', authMiddleware, async (req, res) => {
  try {
    const { scope = 'uncategorized' } = req.body;

    const conn = await pool.getConnection();

    let scopeClause;
    switch (scope) {
      case 'all':         scopeClause = '';                                         break;
      case 'auto_only':   scopeClause = ' AND categorized_source = "auto"';         break;
      case 'manual_only': scopeClause = ' AND categorized_source = "manual"';       break;
      default:            scopeClause = ' AND category_id IS NULL';                 break;
    }

    const [categories] = await conn.execute(
      'SELECT id, name FROM categories WHERE user_id = ?',
      [req.userId]
    );

    let userRules = [];
    try {
      const [rules] = await conn.execute(
        `SELECT r.pattern_text, r.pattern_type, r.is_active, c.name as category_name
         FROM user_categorization_rules r
         JOIN categories c ON r.category_id = c.id
         WHERE r.user_id = ? AND r.is_active = 1`,
        [req.userId]
      );
      userRules = rules;
    } catch {
      // Table may not exist yet — safe to proceed without user rules
    }

    // VIEW includes entry_type so we know which physical table to UPDATE
    const [transactions] = await conn.execute(
      `SELECT id, description, amount, entry_type FROM transactions WHERE user_id = ?${scopeClause}`,
      [req.userId]
    );

    let categorizedCount = 0;

    for (const txn of transactions) {
      const suggested = categorizer.categorizeTransaction(txn.description, txn.amount, userRules);
      if (!suggested) continue;

      const match = categories.find(c => c.name.toLowerCase() === suggested.toLowerCase());
      if (!match) continue;

      const table = txn.entry_type === 'deposit' ? 'deposits' : 'withdrawals';
      await conn.execute(
        `UPDATE ${table} SET category_id = ?, is_categorized = 1, categorized_source = "auto" WHERE id = ?`,
        [match.id, txn.id]
      );
      categorizedCount++;
    }

    conn.release();
    res.json({
      success: true,
      scope,
      processed: transactions.length,
      categorized: categorizedCount,
      skipped: transactions.length - categorizedCount
    });
  } catch (error) {
    console.error('Auto-categorize error:', error);
    res.status(500).json({ error: 'Auto-categorize failed' });
  }
});

module.exports = router;
