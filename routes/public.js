const express = require('express');
const db = require('../db/pool');
const router = express.Router();

// Small process-local limiter: at most five new enquiries from one IP per 15 minutes.
// For a multi-instance deployment, replace this Map with a shared store such as Redis.
const enquiryAttempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of enquiryAttempts) if (entry.resetAt <= now) enquiryAttempts.delete(ip);
}, WINDOW_MS).unref();

function limitEnquiries(req, res, next) {
  const ip = req.ip;
  const now = Date.now();
  let entry = enquiryAttempts.get(ip);
  if (!entry || entry.resetAt <= now) entry = { count: 0, resetAt: now + WINDOW_MS };
  entry.count += 1;
  enquiryAttempts.set(ip, entry);
  if (entry.count > MAX_ATTEMPTS) return res.status(429).json({ success: false, message: 'Too many enquiries. Please try again later.' });
  next();
}

router.get('/plans', async (_req, res, next) => {
  try {
    const [plans] = await db.execute('SELECT name, price, duration_label FROM plans ORDER BY id');
    res.json(plans);
  } catch (error) { next(error); }
});

router.get('/health', async (_req, res, next) => {
  try {
    await db.execute('SELECT 1');
    res.json({ status: 'ok', db: 'connected' });
  } catch (error) { next(error); }
});

router.get('/settings', async (_req, res, next) => {
  try {
    const [rows] = await db.execute('SELECT `key`, `value` FROM settings');
    res.json(Object.fromEntries(rows.map(row => [row.key, row.value])));
  } catch (error) { next(error); }
});

router.post('/enquiry', limitEnquiries, async (req, res, next) => {
  try {
    const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
    const phone = typeof req.body.phone === 'string' ? req.body.phone.replace(/\D/g, '') : '';
    const fitnessGoal = typeof req.body.fitness_goal === 'string' ? req.body.fitness_goal.trim() : '';
    const plan = typeof req.body.plan_interested === 'string' ? req.body.plan_interested.trim().toLowerCase() : '';
    if (name.length < 2 || name.length > 120) return res.status(400).json({ success: false, message: 'Please enter a name between 2 and 120 characters.' });
    if (!/^[6-9]\d{9}$/.test(phone)) return res.status(400).json({ success: false, message: 'Enter a valid 10-digit Indian mobile number.' });
    if (!fitnessGoal || fitnessGoal.length > 120) return res.status(400).json({ success: false, message: 'Please select a fitness goal.' });
    const allowedPlans = ['monthly', 'quarterly', 'yearly'];
    const planInterested = allowedPlans.includes(plan) ? plan : null;
    await db.execute(
      'INSERT INTO enquiries (name, phone, fitness_goal, plan_interested) VALUES (?, ?, ?, ?)',
      [name, phone, fitnessGoal, planInterested]
    );
    res.status(201).json({ success: true, message: 'Thanks! The AMF THE GYM team will contact you soon.' });
  } catch (error) { next(error); }
});

module.exports = router;
