const express = require('express');
const multer = require('multer');
const authMiddleware = require('../middleware/auth');
const fileParser = require('../controllers/fileParser');
const categorizer = require('../controllers/categorizer');
const { pool } = require('../config/database');
const fs = require('fs');
const path = require('path');

const router = express.Router();

const uploadDir = path.join(__dirname, '../uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = file.originalname.split('.').pop().toLowerCase();
    ['csv', 'xlsx', 'xls'].includes(ext)
      ? cb(null, true)
      : cb(new Error('Invalid file type. Supported: CSV, XLS, XLSX'));
  }
});

/**
 * Fetch the original DB record matching (user, date, amount, description).
 * Returns the row with category info, or null if not found.
 */
async function findOriginal(connection, table, userId, txn) {
  const [rows] = await connection.execute(
    `SELECT t.id, t.date, t.description, t.amount,
            t.source_file, t.created_at,
            c.name AS category
     FROM ${table} t
     LEFT JOIN categories c ON t.category_id = c.id
     WHERE t.user_id = ? AND t.date = ? AND t.amount = ? AND t.description = ?
     LIMIT 1`,
    [userId, txn.date, txn.amount, txn.description]
  );
  return rows[0] || null;
}

/**
 * INSERT a single transaction into the right physical table.
 * Returns the insertId.
 */
async function insertTxn(connection, userId, txn, accountName, sourceFile, categories) {
  const table  = txn.transaction_type === 'credit' ? 'deposits' : 'withdrawals';
  const catRow = txn.suggestedCategory
    ? categories.find(c => c.name.toLowerCase() === (txn.suggestedCategory || '').toLowerCase())
    : null;

  const [result] = await connection.execute(
    `INSERT INTO ${table}
       (user_id, date, description, amount, category_id, account_name,
        source_file, is_categorized, categorized_source,
        closing_balance, cheque_number)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      userId, txn.date, txn.description, txn.amount,
      catRow?.id || null, accountName || null, sourceFile || null,
      catRow ? 1 : 0, catRow ? 'auto' : null,
      txn.closing_balance || null, txn.cheque_number || null,
    ]
  );
  return result.insertId;
}

/* ────────────────────────────────────────────────────────────────
 * POST /api/upload/preview
 * Read headers + 5 sample rows from the file — no DB operations.
 * Returns: { headers, previewRows, headerRowIndex }
 * ──────────────────────────────────────────────────────────────── */
router.post('/preview', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });
    const preview = await fileParser.previewFile(req.file.buffer, req.file.originalname);
    res.json(preview);
  } catch (error) {
    console.error('Preview error:', error);
    res.status(500).json({ error: error.message || 'Failed to read file headers' });
  }
});

/* ────────────────────────────────────────────────────────────────
 * PHASE 1  POST /api/upload
 * Parse + analyze — NOTHING is written to the database.
 * Accepts optional `mapping` JSON string in form data.
 * Returns: { situation, newRecords[], duplicates[], totalInFile, sourceFile, accountName }
 * ──────────────────────────────────────────────────────────────── */
router.post('/', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    const { accountName, mapping: mappingStr } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No file uploaded' });

    const fileType = await fileParser.detectFileType(req.file.originalname);
    let transactions = [];

    const mapping = mappingStr ? JSON.parse(mappingStr) : null;

    if (mapping) {
      transactions = await fileParser.parseWithMapping(req.file.buffer, req.file.originalname, mapping);
    } else if (fileType === 'excel') {
      transactions = await fileParser.parseExcel(req.file.buffer, req.file.originalname);
    } else if (fileType === 'csv') {
      transactions = await fileParser.parseCSV(req.file.buffer.toString('utf-8'));
    }

    if (transactions.length === 0) {
      return res.status(400).json({ error: 'No transactions found in file' });
    }

    // Load user's custom rules so they're applied during categorization
    const connection0 = await pool.getConnection();
    const [userRules] = await connection0.execute(
      `SELECT r.pattern_text, r.pattern_type, c.name AS category_name, r.is_active
       FROM user_categorization_rules r
       JOIN categories c ON r.category_id = c.id
       WHERE r.user_id = ? AND r.is_active = 1`,
      [req.userId]
    );
    connection0.release();

    // Auto-categorize all rows (built-in patterns + user rules)
    const categorized = await categorizer.bulkCategorize(transactions, userRules);
    const connection  = await pool.getConnection();

    const newRecords = [];
    const duplicates = [];

    // ── NO within-file dedup ──
    // Each row in the file is checked against the DB only.
    // Identical rows inside the same file are ALL treated as new —
    // the user may have genuinely made the same transaction twice.
    for (const txn of categorized) {
      const table    = txn.transaction_type === 'credit' ? 'deposits' : 'withdrawals';
      const original = await findOriginal(connection, table, req.userId, txn);

      if (original) {
        duplicates.push({
          incoming: {
            date:             txn.date,
            description:      txn.description,
            amount:           txn.amount,
            transaction_type: txn.transaction_type || 'debit',
            suggestedCategory: txn.suggestedCategory || null,
          },
          original: {
            id:          original.id,
            date:        original.date,
            description: original.description,
            amount:      original.amount,
            category:    original.category || 'Uncategorized',
            source_file: original.source_file || 'Unknown',
            created_at:  original.created_at,
            entry_type:  table === 'deposits' ? 'deposit' : 'withdrawal',
          },
        });
      } else {
        newRecords.push({
          date:             txn.date,
          description:      txn.description,
          amount:           txn.amount,
          transaction_type: txn.transaction_type || 'debit',
          suggestedCategory: txn.suggestedCategory || null,
          closing_balance:  txn.closing_balance   || null,
          cheque_number:    txn.cheque_number      || null,
        });
      }
    }

    connection.release();

    // Determine situation for the frontend decision popup
    let situation;
    if (duplicates.length === 0)       situation = 'clean';           // all new — no popup, auto-confirm
    else if (newRecords.length === 0)  situation = 'all_duplicate';   // 100% already in DB — "file skipped" popup
    else                               situation = 'partial_overlap'; // mix — comparison popup

    res.json({
      situation,
      totalInFile:  transactions.length,
      newRecords,
      duplicates,
      sourceFile:   req.file.originalname,
      fileType,
      accountName:  accountName || null,
    });
  } catch (error) {
    console.error('Upload analyze error:', error);
    res.status(500).json({ error: error.message || 'Upload analysis failed' });
  }
});

/* ────────────────────────────────────────────────────────────────
 * PHASE 2  POST /api/upload/confirm
 * Insert the records the user approved after seeing the popup.
 * Body: { transactions[], accountName, sourceFile, fileType }
 * ──────────────────────────────────────────────────────────────── */
router.post('/confirm', authMiddleware, async (req, res) => {
  try {
    const { transactions, accountName, sourceFile, fileType } = req.body;
    if (!Array.isArray(transactions) || transactions.length === 0) {
      return res.status(400).json({ error: 'No transactions provided' });
    }

    const connection = await pool.getConnection();

    // Log file upload
    await connection.execute(
      'INSERT INTO file_uploads (user_id, file_name, file_type, status, transactions_count) VALUES (?, ?, ?, ?, ?)',
      [req.userId, sourceFile || 'unknown', fileType || 'imported', 'success', transactions.length]
    );

    // Load categories once for the whole batch
    const [categories] = await connection.execute(
      'SELECT id, name FROM categories WHERE user_id = ?',
      [req.userId]
    );

    const inserted = [];

    for (const txn of transactions) {
      const id = await insertTxn(connection, req.userId, txn, accountName, sourceFile, categories);
      inserted.push({ id, ...txn });
    }

    connection.release();

    const categorizedCount = inserted.filter(t => t.suggestedCategory).length;

    res.json({
      success:       true,
      inserted:      inserted.length,
      categorized:   categorizedCount,
      uncategorized: inserted.length - categorizedCount,
      transactions:  inserted.slice(0, 10),
    });
  } catch (error) {
    console.error('Upload confirm error:', error);
    res.status(500).json({ error: 'Insert failed' });
  }
});

/* ────────────────────────────────────────────────────────────────
 * POST /api/upload/force-insert
 * Inserts user-selected skipped records bypassing all dedup.
 * (Kept for any leftover use from the old flow.)
 * ──────────────────────────────────────────────────────────────── */
router.post('/force-insert', authMiddleware, async (req, res) => {
  try {
    const { transactions, accountName } = req.body;
    if (!Array.isArray(transactions) || transactions.length === 0) {
      return res.status(400).json({ error: 'No transactions provided' });
    }

    const connection  = await pool.getConnection();
    const [categories] = await connection.execute(
      'SELECT id, name FROM categories WHERE user_id = ?',
      [req.userId]
    );

    const inserted = [];
    for (const txn of transactions) {
      const id = await insertTxn(connection, req.userId, txn, accountName, 'manual-override', categories);
      inserted.push({ id, ...txn });
    }

    connection.release();
    res.json({ success: true, inserted: inserted.length, transactions: inserted });
  } catch (error) {
    console.error('Force-insert error:', error);
    res.status(500).json({ error: 'Force insert failed' });
  }
});

module.exports = router;
