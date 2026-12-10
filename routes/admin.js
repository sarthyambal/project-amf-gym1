const express = require('express');
const bcrypt = require('bcrypt');
const db = require('../db/pool');
const router = express.Router();

// Every route below the login endpoints requires an authenticated admin session.
function requireAdmin(req, res, next) {
  if (!req.session.admin) return res.status(401).json({ success: false, message: 'Please log in again.' });
  next();
}
const validPhone = value => /^[6-9]\d{9}$/.test(String(value || '').replace(/\D/g, ''));
const validPlans = ['monthly', 'quarterly', 'yearly'];
const loginAttempts = new Map();
function limitLogin(req, res, next) {
  const now = Date.now();
  const attempt = loginAttempts.get(req.ip);
  if (!attempt || attempt.resetAt <= now) { loginAttempts.delete(req.ip); return next(); }
  if (attempt.count > 10) return res.status(429).json({ success: false, message: 'Too many login attempts. Try again in 15 minutes.' });
  next();
}
function recordLoginFailure(ip) {
  const now = Date.now();
  let attempt = loginAttempts.get(ip);
  if (!attempt || attempt.resetAt <= now) attempt = { count: 0, resetAt: now + 15 * 60 * 1000 };
  attempt.count += 1;
  loginAttempts.set(ip, attempt);
}

router.post('/login', limitLogin, async (req, res, next) => {
  try {
    const username = typeof req.body.username === 'string' ? req.body.username.trim() : '';
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    const [rows] = await db.execute('SELECT id, username, password_hash FROM admins WHERE username = ? LIMIT 1', [username]);
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) {
      recordLoginFailure(req.ip);
      return res.status(401).json({ success: false, message: 'Incorrect username or password.' });
    }
    loginAttempts.delete(req.ip);
    // Regenerate the session ID after login to prevent session fixation.
    req.session.regenerate(error => {
      if (error) return next(error);
      req.session.admin = { id: rows[0].id, username: rows[0].username };
      req.session.save(saveError => {
        if (saveError) return next(saveError);
        res.json({ success: true, username: rows[0].username });
      });
    });
  } catch (error) { next(error); }
});

router.get('/me', (req, res) => {
  res.json({ success: true, authenticated: Boolean(req.session.admin), username: req.session.admin?.username || null });
});

router.post('/logout', requireAdmin, (req, res, next) => {
  req.session.destroy(error => {
    if (error) return next(error);
    res.clearCookie('amf.sid');
    res.json({ success: true, message: 'Logged out.' });
  });
});

router.get('/dashboard', requireAdmin, async (_req, res, next) => {
  try {
    const [[{ newEnquiries }]] = await db.execute("SELECT COUNT(*) AS newEnquiries FROM enquiries WHERE status = 'new'");
    const [[{ activeMembers }]] = await db.execute('SELECT COUNT(*) AS activeMembers FROM members WHERE end_date >= CURDATE()');
    const [[{ expiringMembers }]] = await db.execute('SELECT COUNT(*) AS expiringMembers FROM members WHERE end_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)');
    res.json({ success: true, newEnquiries, activeMembers, expiringMembers });
  } catch (error) { next(error); }
});

router.get('/enquiries', requireAdmin, async (req, res, next) => {
  try {
    const status = ['new', 'contacted', 'joined'].includes(req.query.status) ? req.query.status : '';
    const search = typeof req.query.search === 'string' ? req.query.search.trim().slice(0, 100) : '';
    const where = [];
    const values = [];
    if (status) { where.push('status = ?'); values.push(status); }
    if (search) { where.push('(name LIKE ? OR phone LIKE ? OR fitness_goal LIKE ?)'); values.push(`%${search}%`, `%${search}%`, `%${search}%`); }
    const sql = `SELECT id, name, phone, fitness_goal, plan_interested, status, created_at FROM enquiries ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY created_at DESC LIMIT 500`;
    const [rows] = await db.execute(sql, values);
    res.json(rows);
  } catch (error) { next(error); }
});

router.patch('/enquiries/:id/status', requireAdmin, async (req, res, next) => {
  try {
    const status = req.body.status;
    if (!['new', 'contacted', 'joined'].includes(status)) return res.status(400).json({ success: false, message: 'Choose new, contacted, or joined.' });
    const [result] = await db.execute('UPDATE enquiries SET status = ? WHERE id = ?', [status, req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Enquiry not found.' });
    res.json({ success: true, message: 'Enquiry status updated.' });
  } catch (error) { next(error); }
});

router.get('/members', requireAdmin, async (_req, res, next) => {
  try {
    const [rows] = await db.execute('SELECT id, name, phone, plan, start_date, end_date, amount_paid, created_at FROM members ORDER BY end_date ASC LIMIT 1000');
    res.json(rows);
  } catch (error) { next(error); }
});

function validateMember(body) {
  const name = typeof body.name === 'string' ? body.name.trim() : '';
  const phone = typeof body.phone === 'string' ? body.phone.replace(/\D/g, '') : '';
  const plan = typeof body.plan === 'string' ? body.plan.toLowerCase() : '';
  const startDate = typeof body.start_date === 'string' ? body.start_date : '';
  const amount = Number(body.amount_paid);
  if (name.length < 2 || name.length > 120) return { error: 'Enter a name between 2 and 120 characters.' };
  if (!validPhone(phone)) return { error: 'Enter a valid 10-digit Indian mobile number.' };
  if (!validPlans.includes(plan)) return { error: 'Choose a valid membership plan.' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || Number.isNaN(Date.parse(`${startDate}T00:00:00Z`))) return { error: 'Enter a valid start date.' };
  if (!Number.isFinite(amount) || amount < 0 || amount > 10000000) return { error: 'Enter a valid amount paid.' };
  return { value: { name, phone, plan, startDate, amount } };
}

router.post('/members', requireAdmin, async (req, res, next) => {
  try {
    const checked = validateMember(req.body);
    if (checked.error) return res.status(400).json({ success: false, message: checked.error });
    const { name, phone, plan, startDate, amount } = checked.value;
    const [result] = await db.execute(
      `INSERT INTO members (name, phone, plan, start_date, end_date, amount_paid)
       VALUES (?, ?, ?, ?, CASE ? WHEN 'monthly' THEN DATE_ADD(?, INTERVAL 1 MONTH) WHEN 'quarterly' THEN DATE_ADD(?, INTERVAL 3 MONTH) ELSE DATE_ADD(?, INTERVAL 1 YEAR) END, ?)`,
      [name, phone, plan, startDate, plan, startDate, startDate, startDate, amount]
    );
    res.status(201).json({ success: true, id: result.insertId, message: 'Member added.' });
  } catch (error) { next(error); }
});

router.put('/members/:id', requireAdmin, async (req, res, next) => {
  try {
    const checked = validateMember(req.body);
    if (checked.error) return res.status(400).json({ success: false, message: checked.error });
    const { name, phone, plan, startDate, amount } = checked.value;
    const [result] = await db.execute(
      `UPDATE members SET name = ?, phone = ?, plan = ?, start_date = ?,
       end_date = CASE ? WHEN 'monthly' THEN DATE_ADD(?, INTERVAL 1 MONTH) WHEN 'quarterly' THEN DATE_ADD(?, INTERVAL 3 MONTH) ELSE DATE_ADD(?, INTERVAL 1 YEAR) END,
       amount_paid = ? WHERE id = ?`,
      [name, phone, plan, startDate, plan, startDate, startDate, startDate, amount, req.params.id]
    );
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Member not found.' });
    res.json({ success: true, message: 'Member updated.' });
  } catch (error) { next(error); }
});

router.delete('/members/:id', requireAdmin, async (req, res, next) => {
  try {
    const [result] = await db.execute('DELETE FROM members WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) return res.status(404).json({ success: false, message: 'Member not found.' });
    res.json({ success: true, message: 'Member deleted.' });
  } catch (error) { next(error); }
});

router.put('/settings', requireAdmin, async (req, res, next) => {
  let connection;
  try {
    connection = await db.getConnection();
    await connection.beginTransaction();
    const timings = [
      ['morning_timing', req.body.morning_timing],
      ['evening_timing', req.body.evening_timing],
      ['phone', req.body.phone],
      ['whatsapp', req.body.whatsapp],
      ['instagram', req.body.instagram]
    ];
    for (const [key, raw] of timings) {
      const value = typeof raw === 'string' ? raw.trim() : '';
      if (value.length > 250) { await connection.rollback(); return res.status(400).json({ success: false, message: `${key} is too long.` }); }
      if (['phone', 'whatsapp'].includes(key) && value) {
        const digits = value.replace(/\D/g, '');
        if (!/^\d{10}$/.test(digits) && !/^91\d{10}$/.test(digits)) {
          await connection.rollback(); return res.status(400).json({ success: false, message: `${key} must be a 10-digit number, optionally prefixed by 91.` });
        }
      }
      await connection.execute('INSERT INTO settings (`key`, `value`) VALUES (?, ?) ON DUPLICATE KEY UPDATE `value` = VALUES(`value`)', [key, value]);
    }
    const plans = req.body.plans;
    if (!Array.isArray(plans) || plans.length !== 3) { await connection.rollback(); return res.status(400).json({ success: false, message: 'Provide all three plan prices.' }); }
    for (const plan of plans) {
      if (!validPlans.includes(plan.name) || !Number.isFinite(Number(plan.price)) || Number(plan.price) < 0 || Number(plan.price) > 1000000) {
        await connection.rollback(); return res.status(400).json({ success: false, message: 'Plan name or price is invalid.' });
      }
      await connection.execute('UPDATE plans SET price = ? WHERE name = ?', [Number(plan.price), plan.name]);
    }
    await connection.commit();
    res.json({ success: true, message: 'Settings saved.' });
  } catch (error) {
    await connection.rollback(); next(error);
  } finally { if (connection) connection.release(); }
});

module.exports = router;
