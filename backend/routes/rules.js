const express = require('express');
const authMiddleware = require('../middleware/auth');
const { pool } = require('../config/database');

const router = express.Router();

// Ensure table exists (self-initialising — no manual migration needed)
const INIT_SQL = `
  CREATE TABLE IF NOT EXISTS user_categorization_rules (
    id           INT PRIMARY KEY AUTO_INCREMENT,
    user_id      INT NOT NULL,
    category_id  INT NOT NULL,
    pattern_text VARCHAR(500) NOT NULL,
    pattern_type ENUM('keyword','regex') DEFAULT 'keyword',
    description  VARCHAR(255) DEFAULT '',
    is_active    TINYINT DEFAULT 1,
    created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE
  )`;

async function ensureTable(connection) {
  await connection.execute(INIT_SQL);
}

// GET /api/rules
router.get('/', authMiddleware, async (req, res) => {
  try {
    const conn = await pool.getConnection();
    await ensureTable(conn);
    const [rows] = await conn.execute(
      `SELECT r.*, c.name as category_name, c.color as category_color
       FROM user_categorization_rules r
       JOIN categories c ON r.category_id = c.id
       WHERE r.user_id = ?
       ORDER BY r.created_at DESC`,
      [req.userId]
    );
    conn.release();
    res.json(rows);
  } catch (err) {
    console.error('Get rules error:', err);
    res.status(500).json({ error: 'Failed to fetch rules' });
  }
});

// POST /api/rules
router.post('/', authMiddleware, async (req, res) => {
  try {
    const { categoryId, patternText, patternType = 'keyword', description = '' } = req.body;
    if (!categoryId || !patternText) {
      return res.status(400).json({ error: 'categoryId and patternText are required' });
    }

    // Validate regex before saving
    if (patternType === 'regex') {
      try { new RegExp(patternText); }
      catch { return res.status(400).json({ error: 'Invalid regular expression' }); }
    }

    const conn = await pool.getConnection();
    await ensureTable(conn);

    // Verify category belongs to this user
    const [cats] = await conn.execute(
      'SELECT id, name FROM categories WHERE id = ? AND user_id = ?',
      [categoryId, req.userId]
    );
    if (cats.length === 0) {
      conn.release();
      return res.status(404).json({ error: 'Category not found' });
    }

    const [result] = await conn.execute(
      'INSERT INTO user_categorization_rules (user_id, category_id, pattern_text, pattern_type, description) VALUES (?, ?, ?, ?, ?)',
      [req.userId, categoryId, patternText.trim(), patternType, description.trim()]
    );
    conn.release();

    res.status(201).json({
      id:           result.insertId,
      user_id:      req.userId,
      category_id:  categoryId,
      category_name: cats[0].name,
      pattern_text: patternText.trim(),
      pattern_type: patternType,
      description:  description.trim(),
      is_active:    1,
    });
  } catch (err) {
    console.error('Create rule error:', err);
    res.status(500).json({ error: 'Failed to create rule' });
  }
});

// PUT /api/rules/:id  (toggle active or update)
router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { is_active, patternText, patternType, description, categoryId } = req.body;

    const conn = await pool.getConnection();
    const [existing] = await conn.execute(
      'SELECT id FROM user_categorization_rules WHERE id = ? AND user_id = ?',
      [id, req.userId]
    );
    if (existing.length === 0) {
      conn.release();
      return res.status(404).json({ error: 'Rule not found' });
    }

    const fields = [];
    const values = [];

    if (is_active !== undefined) { fields.push('is_active = ?'); values.push(is_active ? 1 : 0); }
    if (patternText !== undefined) {
      if (patternType === 'regex') {
        try { new RegExp(patternText); }
        catch { conn.release(); return res.status(400).json({ error: 'Invalid regular expression' }); }
      }
      fields.push('pattern_text = ?'); values.push(patternText.trim());
    }
    if (patternType !== undefined) { fields.push('pattern_type = ?'); values.push(patternType); }
    if (description !== undefined) { fields.push('description = ?'); values.push(description.trim()); }
    if (categoryId !== undefined)  { fields.push('category_id = ?'); values.push(categoryId); }

    if (fields.length > 0) {
      values.push(id);
      await conn.execute(`UPDATE user_categorization_rules SET ${fields.join(', ')} WHERE id = ?`, values);
    }
    conn.release();
    res.json({ success: true });
  } catch (err) {
    console.error('Update rule error:', err);
    res.status(500).json({ error: 'Failed to update rule' });
  }
});

// DELETE /api/rules/:id
router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const conn = await pool.getConnection();
    await conn.execute(
      'DELETE FROM user_categorization_rules WHERE id = ? AND user_id = ?',
      [id, req.userId]
    );
    conn.release();
    res.json({ success: true });
  } catch (err) {
    console.error('Delete rule error:', err);
    res.status(500).json({ error: 'Failed to delete rule' });
  }
});

module.exports = router;
