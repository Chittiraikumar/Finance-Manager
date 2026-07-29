const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

// Auto-create table on startup
pool.getConnection().then(conn => {
  conn.execute(`
    CREATE TABLE IF NOT EXISTS bank_column_mappings (
      id                   INT AUTO_INCREMENT PRIMARY KEY,
      user_id              INT          NOT NULL,
      bank_name            VARCHAR(100) NOT NULL,
      date_col             VARCHAR(150),
      description_col      VARCHAR(150),
      debit_col            VARCHAR(150),
      credit_col           VARCHAR(150),
      amount_col           VARCHAR(150),
      closing_balance_col  VARCHAR(150),
      cheque_number_col    VARCHAR(150),
      created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uk_user_bank (user_id, bank_name)
    )
  `).then(() => conn.release()).catch(e => { conn.release(); console.error('bank_column_mappings table error:', e.message); });
}).catch(console.error);

// GET /api/bank-mappings — all saved mappings for the user
router.get('/', authMiddleware, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(
      'SELECT * FROM bank_column_mappings WHERE user_id = ? ORDER BY bank_name',
      [req.userId]
    );
    conn.release();
    res.json(rows);
  } catch {
    res.status(500).json({ error: 'Failed to fetch mappings' });
  }
});

// GET /api/bank-mappings/:bankName — get one bank's saved mapping
router.get('/:bankName', authMiddleware, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    const [rows] = await conn.execute(
      'SELECT * FROM bank_column_mappings WHERE user_id = ? AND bank_name = ?',
      [req.userId, req.params.bankName]
    );
    conn.release();
    if (!rows[0]) return res.status(404).json({ error: 'No saved mapping for this bank' });
    res.json(rows[0]);
  } catch {
    res.status(500).json({ error: 'Failed to fetch mapping' });
  }
});

// POST /api/bank-mappings — save or update a mapping
router.post('/', authMiddleware, async (req, res) => {
  const { bankName, dateCol, descriptionCol, debitCol, creditCol,
          amountCol, closingBalanceCol, chequeNumberCol } = req.body;
  if (!bankName) return res.status(400).json({ error: 'bankName is required' });
  try {
    const conn = await pool.getConnection();
    await conn.execute(
      `INSERT INTO bank_column_mappings
         (user_id, bank_name, date_col, description_col, debit_col, credit_col,
          amount_col, closing_balance_col, cheque_number_col)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         date_col             = VALUES(date_col),
         description_col      = VALUES(description_col),
         debit_col            = VALUES(debit_col),
         credit_col           = VALUES(credit_col),
         amount_col           = VALUES(amount_col),
         closing_balance_col  = VALUES(closing_balance_col),
         cheque_number_col    = VALUES(cheque_number_col),
         updated_at           = CURRENT_TIMESTAMP`,
      [req.userId, bankName,
       dateCol || null, descriptionCol || null,
       debitCol || null, creditCol || null, amountCol || null,
       closingBalanceCol || null, chequeNumberCol || null]
    );
    conn.release();
    res.json({ success: true });
  } catch (e) {
    console.error('Save mapping error:', e);
    res.status(500).json({ error: 'Failed to save mapping' });
  }
});

// DELETE /api/bank-mappings/:bankName — remove a saved mapping
router.delete('/:bankName', authMiddleware, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    await conn.execute(
      'DELETE FROM bank_column_mappings WHERE user_id = ? AND bank_name = ?',
      [req.userId, req.params.bankName]
    );
    conn.release();
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Failed to delete mapping' });
  }
});

module.exports = router;
