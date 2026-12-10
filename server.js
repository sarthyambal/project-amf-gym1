require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const MySQLStore = require('express-mysql-session')(session);
const db = require('./db/pool');
const publicRoutes = require('./routes/public');
const adminRoutes = require('./routes/admin');

const app = express();
const port = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET.length < 32 || process.env.SESSION_SECRET === 'replace_this_with_a_long_random_secret') {
  console.error('Set SESSION_SECRET in .env to a private random value of at least 32 characters.');
  process.exit(1);
}
if (isProduction) app.set('trust proxy', 1);
const sessionStore = new MySQLStore({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  clearExpired: true,
  checkExpirationInterval: 15 * 60 * 1000,
  expiration: 8 * 60 * 60 * 1000
});

app.disable('x-powered-by');
// Log every API request, including parser and session errors.
app.use('/api', (req, res, next) => {
  res.on('finish', () => console.log(`${req.method} ${req.originalUrl} ${res.statusCode}`));
  next();
});
// Parse request bodies before API routes so route handlers always receive JSON data.
app.use(express.json({ limit: '20kb' }));
app.use(express.urlencoded({ extended: true, limit: '20kb' }));
app.use(session({
  name: 'amf.sid',
  secret: process.env.SESSION_SECRET,
  store: sessionStore,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: isProduction,
    maxAge: 8 * 60 * 60 * 1000
  }
}));

app.use('/api', publicRoutes);
app.use('/api/admin', adminRoutes);
app.get('/admin', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'admin.html')));
app.use('/api', (_req, res) => res.status(404).json({ success: false, message: 'Route not found' }));
app.use(express.static(path.join(__dirname, 'public'), { extensions: ['html'] }));
app.get('*', (_req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

// Return a generic error to browsers; detailed database errors stay in server logs.
app.use((error, _req, res, _next) => {
  console.error(error);
  if (res.headersSent) return;
  res.status(500).json({ success: false, message: error.message || 'Something went wrong.' });
});

async function startServer() {
  let connection;
  try {
    connection = await db.getConnection();
    await connection.ping();
    console.log('✅ MySQL connected');
  } catch (error) {
    console.error(`❌ MySQL connection failed: ${error.message}`);
  } finally {
    if (connection) connection.release();
  }
  app.listen(port, () => console.log(`AMF THE GYM server listening on http://localhost:${port}`));
}

startServer();
