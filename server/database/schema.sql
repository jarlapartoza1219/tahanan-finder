-- TahananFinder database schema (MySQL 8)
CREATE DATABASE IF NOT EXISTS tahananfinder
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE tahananfinder;

-- ---------------------------------------------------------
-- USERS: admin accounts and public users (students/workers)
-- ---------------------------------------------------------
CREATE TABLE users (
  id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  phone         VARCHAR(20),
  role          ENUM('admin','user') NOT NULL DEFAULT 'user',
  user_type     ENUM('student','worker') NULL,       -- NULL for admins
  is_active     TINYINT(1) NOT NULL DEFAULT 1,
  created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- ROOMS
-- ---------------------------------------------------------
CREATE TABLE rooms (
  id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  title       VARCHAR(120) NOT NULL,
  description TEXT,
  location    VARCHAR(150) NOT NULL,
  price       DECIMAL(10,2) NOT NULL CHECK (price >= 0),   -- monthly rent
  capacity    TINYINT UNSIGNED NOT NULL DEFAULT 1,
  status      ENUM('vacant','occupied','maintenance') NOT NULL DEFAULT 'vacant',
  created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_rooms_status (status),
  INDEX idx_rooms_location (location),
  INDEX idx_rooms_price (price)
) ENGINE=InnoDB;

CREATE TABLE room_images (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  room_id    INT UNSIGNED NOT NULL,
  image_path VARCHAR(255) NOT NULL,
  is_primary TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- APPLICATIONS: submitted -> approved -> moved_in | declined
-- ---------------------------------------------------------
CREATE TABLE applications (
  id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id                 INT UNSIGNED NOT NULL,
  room_id                 INT UNSIGNED NOT NULL,
  applicant_name          VARCHAR(100) NOT NULL,
  phone                   VARCHAR(20) NOT NULL,
  school_or_workplace     VARCHAR(150) NOT NULL,
  emergency_contact_name  VARCHAR(100) NOT NULL,
  emergency_contact_phone VARCHAR(20) NOT NULL,
  desired_move_in_date    DATE NOT NULL,
  message                 TEXT,
  terms_accepted          TINYINT(1) NOT NULL DEFAULT 0,
  terms_accepted_at       DATETIME NULL,
  status                  ENUM('submitted','approved','moved_in','declined')
                          NOT NULL DEFAULT 'submitted',
  decline_reason          VARCHAR(255) NULL,
  reviewed_by             INT UNSIGNED NULL,
  created_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at              TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)     REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (room_id)     REFERENCES rooms(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_app_status (status),
  INDEX idx_app_user (user_id),
  CONSTRAINT chk_terms CHECK (terms_accepted = 1)   -- cannot submit without agreeing
) ENGINE=InnoDB;

-- Log of every status change (powers the tracking timeline)
CREATE TABLE application_history (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  application_id INT UNSIGNED NOT NULL,
  old_status     ENUM('submitted','approved','moved_in','declined') NULL,
  new_status     ENUM('submitted','approved','moved_in','declined') NOT NULL,
  changed_by     INT UNSIGNED NULL,
  note           VARCHAR(255) NULL,
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE CASCADE,
  FOREIGN KEY (changed_by)     REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- TENANTS: created when an application becomes "moved_in"
-- ---------------------------------------------------------
CREATE TABLE tenants (
  id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id        INT UNSIGNED NOT NULL,
  room_id        INT UNSIGNED NOT NULL,
  application_id INT UNSIGNED NOT NULL UNIQUE,
  move_in_date   DATE NOT NULL,
  move_out_date  DATE NULL,
  deposit_amount DECIMAL(10,2) NOT NULL DEFAULT 0,
  monthly_rent   DECIMAL(10,2) NOT NULL,
  status         ENUM('active','moved_out') NOT NULL DEFAULT 'active',
  created_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id)        REFERENCES users(id)        ON DELETE RESTRICT,
  FOREIGN KEY (room_id)        REFERENCES rooms(id)        ON DELETE RESTRICT,
  FOREIGN KEY (application_id) REFERENCES applications(id) ON DELETE RESTRICT,
  INDEX idx_tenants_status (status)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- PAYMENTS: monthly rent records per tenant
-- ---------------------------------------------------------
CREATE TABLE payments (
  id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  tenant_id  INT UNSIGNED NOT NULL,
  amount     DECIMAL(10,2) NOT NULL CHECK (amount > 0),
  due_date   DATE NOT NULL,
  paid_date  DATE NULL,
  status     ENUM('paid','unpaid','overdue','pending') NOT NULL DEFAULT 'unpaid',  -- pending = waiting for the owner to confirm
  method     VARCHAR(30) NULL,            -- cash, GCash, bank transfer...
  reference_no  VARCHAR(40)  NULL,        -- e.g. the GCash reference number
  submitted_at  DATETIME     NULL,        -- when the tenant said they paid
  reject_reason VARCHAR(255) NULL,        -- why the owner did not confirm it
  notes      VARCHAR(255) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (tenant_id) REFERENCES tenants(id) ON DELETE CASCADE,
  INDEX idx_pay_status (status),
  INDEX idx_pay_due (due_date)
) ENGINE=InnoDB;

-- ---------------------------------------------------------
-- ACTIVITY LOGS: who did what, and when (append-only through the API)
-- ---------------------------------------------------------
CREATE TABLE activity_logs (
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

-- ---------------------------------------------------------
-- SETTINGS: the owner's GCash number and account name, etc.
-- ---------------------------------------------------------
CREATE TABLE settings (
  name       VARCHAR(50)  PRIMARY KEY,
  value      VARCHAR(255) NOT NULL DEFAULT '',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

INSERT INTO settings (name, value) VALUES ('gcash_number', ''), ('gcash_name', ''), ('cash_note', '');
