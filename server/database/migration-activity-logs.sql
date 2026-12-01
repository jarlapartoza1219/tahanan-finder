-- Run this ONCE in MySQL Workbench (as root) if your database already exists.
-- It adds the activity log table. Nothing else changes.
USE tahananfinder;

CREATE TABLE IF NOT EXISTS activity_logs (
  id          BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id     INT UNSIGNED NULL,
  user_name   VARCHAR(100) NULL,   -- copied at the time, so the log survives if the user is deleted
  user_role   ENUM('admin','user') NULL,
  action      VARCHAR(30)  NOT NULL,   -- login, create, update, delete, approve, move_in, ...
  entity      VARCHAR(30)  NOT NULL,   -- user, room, application, tenant, payment, report
  entity_id   INT UNSIGNED NULL,
  description VARCHAR(255) NOT NULL,
  ip_address  VARCHAR(45)  NULL,
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_log_created (created_at),
  INDEX idx_log_user (user_id),
  INDEX idx_log_action (action),
  INDEX idx_log_entity (entity, entity_id)
) ENGINE=InnoDB;
