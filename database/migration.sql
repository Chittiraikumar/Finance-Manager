-- ================================================================
-- Finance Manager — Complete Database Migration
-- Single-file schema; run once on a fresh database.
-- Replaces: schema.sql + alter-schema.sql + split-transactions.sql
-- ================================================================

-- Safer defaults
SET FOREIGN_KEY_CHECKS = 0;
SET sql_mode = 'STRICT_TRANS_TABLES,NO_ZERO_DATE,ERROR_FOR_DIVISION_BY_ZERO';

-- ─── 1. Users ────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS users (
  id            INT           PRIMARY KEY AUTO_INCREMENT,
  email         VARCHAR(255)  UNIQUE NOT NULL,
  password_hash VARCHAR(255)  NOT NULL,
  full_name     VARCHAR(255),
  company_name  VARCHAR(255),
  created_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP     DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_email (email)
);

-- ─── 2. Categories ───────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS categories (
  id           INT         PRIMARY KEY AUTO_INCREMENT,
  user_id      INT         NOT NULL,
  name         VARCHAR(100) NOT NULL,
  label        VARCHAR(50),
  color        VARCHAR(7),
  is_predefined BOOLEAN    DEFAULT FALSE,
  created_at   TIMESTAMP   DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE KEY uk_user_category (user_id, name),
  INDEX idx_user (user_id)
);

-- ─── 3. Withdrawals (debits / spending) ─────────────────────────
--    Physical table — never query this directly from application code.
--    Use the `transactions` VIEW instead.
CREATE TABLE IF NOT EXISTS withdrawals (
  id                 INT           PRIMARY KEY AUTO_INCREMENT,
  user_id            INT           NOT NULL,
  date               DATE          NOT NULL,
  description        TEXT          NOT NULL,
  amount             DECIMAL(12,2) NOT NULL,
  category_id        INT           DEFAULT NULL,
  account_name       VARCHAR(255),
  source_file        VARCHAR(255),
  is_categorized     TINYINT       DEFAULT 0,
  categorized_source ENUM('auto','manual') DEFAULT NULL,
  notes              TEXT,
  closing_balance    DECIMAL(12,2) DEFAULT NULL,
  cheque_number      VARCHAR(50)   DEFAULT NULL,
  created_at         TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  INDEX idx_user_date   (user_id, date),
  INDEX idx_category    (category_id),
  INDEX idx_categorized (user_id, is_categorized)
);

-- ─── 4. Deposits (credits / income) ─────────────────────────────
CREATE TABLE IF NOT EXISTS deposits (
  id                 INT           PRIMARY KEY AUTO_INCREMENT,
  user_id            INT           NOT NULL,
  date               DATE          NOT NULL,
  description        TEXT          NOT NULL,
  amount             DECIMAL(12,2) NOT NULL,
  category_id        INT           DEFAULT NULL,
  account_name       VARCHAR(255),
  source_file        VARCHAR(255),
  is_categorized     TINYINT       DEFAULT 0,
  categorized_source ENUM('auto','manual') DEFAULT NULL,
  notes              TEXT,
  closing_balance    DECIMAL(12,2) DEFAULT NULL,
  cheque_number      VARCHAR(50)   DEFAULT NULL,
  created_at         TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL,
  INDEX idx_user_date   (user_id, date),
  INDEX idx_category    (category_id),
  INDEX idx_categorized (user_id, is_categorized)
);

-- ─── 5. Transactions VIEW ────────────────────────────────────────
--    Read-only unified view over withdrawals + deposits.
--    `transaction_type`: 'debit' | 'credit'   — tells the code what kind of money movement
--    `entry_type`      : 'withdrawal'|'deposit'— tells the code which physical table to UPDATE/DELETE
DROP VIEW IF EXISTS transactions;
CREATE VIEW transactions AS
  SELECT
    id, user_id, date, description, amount, category_id,
    account_name, source_file, is_categorized, categorized_source,
    notes, closing_balance, cheque_number, created_at,
    'debit'      AS transaction_type,
    'withdrawal' AS entry_type
  FROM withdrawals
  UNION ALL
  SELECT
    id, user_id, date, description, amount, category_id,
    account_name, source_file, is_categorized, categorized_source,
    notes, closing_balance, cheque_number, created_at,
    'credit'  AS transaction_type,
    'deposit' AS entry_type
  FROM deposits;

-- ─── 6. Budgets ──────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS budgets (
  id              INT           PRIMARY KEY AUTO_INCREMENT,
  user_id         INT           NOT NULL,
  category_id     INT,
  period          VARCHAR(20),
  limit_amount    DECIMAL(10,2) NOT NULL,
  alert_threshold INT,
  created_at      TIMESTAMP     DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
  INDEX idx_user (user_id)
);

-- ─── 7. File uploads log ─────────────────────────────────────────
CREATE TABLE IF NOT EXISTS file_uploads (
  id                 INT          PRIMARY KEY AUTO_INCREMENT,
  user_id            INT          NOT NULL,
  file_name          VARCHAR(255),
  file_type          VARCHAR(20),
  status             VARCHAR(20),
  transactions_count INT,
  error_message      TEXT,
  uploaded_at        TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_user (user_id)
);

-- ─── 8. Auto-categorisation rules ───────────────────────────────
CREATE TABLE IF NOT EXISTS user_categorization_rules (
  id           INT          PRIMARY KEY AUTO_INCREMENT,
  user_id      INT          NOT NULL,
  category_id  INT          NOT NULL,
  pattern_text VARCHAR(500) NOT NULL,
  pattern_type ENUM('keyword','regex') DEFAULT 'keyword',
  description  VARCHAR(255) DEFAULT '',
  is_active    TINYINT      DEFAULT 1,
  created_at   TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)     REFERENCES users(id)      ON DELETE CASCADE,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE CASCADE,
  INDEX idx_user_active (user_id, is_active)
);

-- ─── 9. Bank column mappings ─────────────────────────────────────
--    Persists how each bank's CSV/Excel columns map to our fields.
--    Auto-created at runtime by bankMappings.js, included here for
--    completeness so a fresh DB has the full schema from the start.
CREATE TABLE IF NOT EXISTS bank_column_mappings (
  id                  INT          PRIMARY KEY AUTO_INCREMENT,
  user_id             INT          NOT NULL,
  bank_name           VARCHAR(100) NOT NULL,
  date_col            VARCHAR(150),
  description_col     VARCHAR(150),
  debit_col           VARCHAR(150),
  credit_col          VARCHAR(150),
  amount_col          VARCHAR(150),
  closing_balance_col VARCHAR(150),
  cheque_number_col   VARCHAR(150),
  created_at          TIMESTAMP    DEFAULT CURRENT_TIMESTAMP,
  updated_at          TIMESTAMP    DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY uk_user_bank (user_id, bank_name),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

SET FOREIGN_KEY_CHECKS = 1;

-- ================================================================
-- How to run:
--   mysql -u root -p your_database < database/migration.sql
--
-- On an existing DB that already ran the old three files:
--   This script is idempotent (CREATE TABLE IF NOT EXISTS, DROP VIEW
--   IF EXISTS / CREATE VIEW) — safe to re-run.  The old
--   transactions_archive table is left untouched if it exists.
-- ================================================================
