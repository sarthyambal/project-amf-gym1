-- Create the database first, then run this file inside it.
CREATE TABLE IF NOT EXISTS enquiries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(10) NOT NULL,
  fitness_goal VARCHAR(120) NOT NULL,
  plan_interested VARCHAR(40) NULL,
  status ENUM('new','contacted','joined') NOT NULL DEFAULT 'new',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_enquiries_status_created (status, created_at),
  INDEX idx_enquiries_phone (phone)
);

CREATE TABLE IF NOT EXISTS members (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  phone VARCHAR(10) NOT NULL,
  plan ENUM('monthly','quarterly','yearly') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  amount_paid DECIMAL(10,2) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_members_end_date (end_date)
);

CREATE TABLE IF NOT EXISTS plans (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name ENUM('monthly','quarterly','yearly') NOT NULL UNIQUE,
  price DECIMAL(10,2) NOT NULL,
  duration_label VARCHAR(40) NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  `key` VARCHAR(80) NOT NULL PRIMARY KEY,
  `value` TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS admins (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  username VARCHAR(80) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

INSERT INTO plans (name, price, duration_label) VALUES
  ('monthly', 600, '1 month'),
  ('quarterly', 1500, '3 months'),
  ('yearly', 4000, '1 year')
ON DUPLICATE KEY UPDATE price = VALUES(price), duration_label = VALUES(duration_label);

INSERT INTO settings (`key`, `value`) VALUES
  ('morning_timing', '5:00 AM – 10:00 AM'),
  ('evening_timing', '5:00 PM – 10:00 PM'),
  ('phone', '7498064100'),
  ('whatsapp', '917498064100'),
  ('instagram', '')
ON DUPLICATE KEY UPDATE `value` = VALUES(`value`);
