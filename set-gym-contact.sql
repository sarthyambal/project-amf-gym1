-- Apply once to an existing AMF THE GYM database to update its public contact numbers.
INSERT INTO settings (`key`, `value`) VALUES
  ('phone', '7498064100'),
  ('whatsapp', '917498064100')
ON DUPLICATE KEY UPDATE `value` = VALUES(`value`);
