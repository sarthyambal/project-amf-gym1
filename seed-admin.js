// Create or update the first administrator using credentials from .env.
require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('./db/pool');

async function seedAdmin() {
  const username = (process.env.ADMIN_USERNAME || '').trim();
  const password = process.env.ADMIN_PASSWORD || '';
  if (username.length < 3 || password.length < 12 || password === 'change_this_to_a_strong_password') {
    throw new Error('Set ADMIN_USERNAME and a unique ADMIN_PASSWORD of at least 12 characters in .env first.');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  await db.execute(
    'INSERT INTO admins (username, password_hash) VALUES (?, ?) ON DUPLICATE KEY UPDATE password_hash = VALUES(password_hash)',
    [username, passwordHash]
  );
  console.log(`Admin "${username}" is ready. The password is stored as a bcrypt hash.`);
}

seedAdmin().catch(error => {
  console.error('Could not seed admin:', error.message);
  process.exitCode = 1;
}).finally(() => db.end());
