-- Run this ONCE in MySQL Workbench (as root) on your existing database.
-- It is safe to run twice. Your data is untouched.
--   1. payments get a new status, "pending" (waiting for the owner to confirm),
--      plus the reference number, the time it was sent, and a rejection reason.
--   2. a small settings table holds the owner's GCash number and account name.
USE tahananfinder;

ALTER TABLE payments
  MODIFY status ENUM('paid','unpaid','overdue','pending') NOT NULL DEFAULT 'unpaid';

-- Add the new columns only if they are not there yet
SET @missing := (SELECT COUNT(*) = 0 FROM information_schema.columns
                 WHERE table_schema = DATABASE() AND table_name = 'payments' AND column_name = 'reference_no');
SET @sql := IF(@missing,
  'ALTER TABLE payments
     ADD COLUMN reference_no  VARCHAR(40)  NULL AFTER method,
     ADD COLUMN submitted_at  DATETIME     NULL AFTER reference_no,
     ADD COLUMN reject_reason VARCHAR(255) NULL AFTER submitted_at',
  'SELECT "payments columns already exist"');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

CREATE TABLE IF NOT EXISTS settings (
  name       VARCHAR(50)  PRIMARY KEY,
  value      VARCHAR(255) NOT NULL DEFAULT '',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT IGNORE INTO settings (name, value) VALUES ('gcash_number', ''), ('gcash_name', ''), ('cash_note', '');
