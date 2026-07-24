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
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = file.originalname.split('.').pop().toLowerCase();
    if (['csv', 'xlsx', 'xls'].includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Supported: CSV, XLS, XLSX'));
    }
  }
});

router.post('/', authMiddleware, upload.single('file'), async (req, res) => {
  try {
    const { accountName } = req.body;

    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }

    const fileType = await fileParser.detectFileType(req.file.originalname);
    let transactions = [];

    if (fileType === 'excel') {
      // Support both .xlsx and .xls files, including bank statements
      transactions = await fileParser.parseExcel(req.file.buffer, req.file.originalname);
    } else if (fileType === 'csv') {
      const text = req.file.buffer.toString('utf-8');
      transactions = await fileParser.parseCSV(text);
    }

    if (transactions.length === 0) {
      return res.status(400).json({ error: 'No transactions found in file' });
    }

    const categorized = await categorizer.bulkCategorize(transactions);
    const connection = await pool.getConnection();

    // Log file upload
    await connection.execute(
      'INSERT INTO file_uploads (user_id, file_name, file_type, status, transactions_count) VALUES (?, ?, ?, ?, ?)',
      [req.userId, req.file.originalname, fileType, 'success', transactions.length]
    );

    const insertedTransactions = [];

    for (const txn of categorized) {
      const [result] = await connection.execute(
        'INSERT INTO transactions (user_id, date, description, amount, account_name, source_file, is_categorized) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          req.userId,
          txn.date,
          txn.description,
          txn.amount,
          accountName || null,
          req.file.originalname,
          txn.suggestedCategory ? 1 : 0
        ]
      );

      if (txn.suggestedCategory) {
        const [categories] = await connection.execute(
          'SELECT id FROM categories WHERE user_id = ? AND name = ?',
          [req.userId, txn.suggestedCategory]
        );

        if (categories.length > 0) {
          await connection.execute(
            'UPDATE transactions SET category_id = ? WHERE id = ?',
            [categories[0].id, result.insertId]
          );
        }
      }

      insertedTransactions.push({
        id: result.insertId,
        ...txn
      });
    }

    connection.release();

    const categorizedCount = insertedTransactions.filter(t => t.suggestedCategory).length;

    res.json({
      success: true,
      fileId: 1,
      transactionsParsed: transactions.length,
      categorized: categorizedCount,
      uncategorized: transactions.length - categorizedCount,
      transactions: insertedTransactions.slice(0, 10)
    });
  } catch (error) {
    console.error('Upload error:', error);
    res.status(500).json({ error: error.message || 'Upload failed' });
  }
});

module.exports = router;
