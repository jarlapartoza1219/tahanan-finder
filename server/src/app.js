const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const env = require('./config/env'); // loads .env and validates it first
const { pool, testConnection } = require('./config/db');
const { apiLimiter } = require('./middleware/rateLimit');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

// ---- Security & parsing middleware ----
app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl, // only our frontend may call the API
    credentials: true,     // allow the auth cookie
  })
);
app.use(express.json({ limit: '10kb' })); // small body limit
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(cookieParser());

// Room photos. 'cross-origin' lets the React app (another port) display them.
app.use(
  '/uploads',
  express.static(path.join(__dirname, '..', 'uploads'), {
    setHeaders: (res) => res.set('Cross-Origin-Resource-Policy', 'cross-origin'),
  })
);

// ---- Routes ----
app.use('/api', apiLimiter);

app.get('/api/health', async (req, res) => {
  await pool.query('SELECT 1'); // proves the DB is reachable
  res.json({ success: true, message: 'TahananFinder API is running.' });
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/rooms', require('./routes/rooms'));
app.use('/api/applications', require('./routes/applications'));
app.use('/api/tenants', require('./routes/tenants'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/users', require('./routes/users'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/reports', require('./routes/reports'));
app.use('/api/logs', require('./routes/logs'));
app.use('/api/settings', require('./routes/settings'));

// ---- Errors (must come last) ----
app.use(notFound);
app.use(errorHandler);

// ---- Start ----
async function start() {
  try {
    await testConnection();
    console.log('MySQL connected.');
    app.listen(env.port, () =>
      console.log(`Server running on http://localhost:${env.port}`)
    );
  } catch (err) {
    console.error('Could not connect to MySQL:', err.message);
    process.exit(1);
  }
}

start();
