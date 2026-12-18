/**
 * @file server.js
 * @description Modern, modular Express bootstrap mounting all sub-routers.
 */

const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const http = require('http');
const path = require('path');
const fs = require('fs');

// Load environment configurations
try {
  const rootEnv = path.resolve(__dirname, '..', '.env');
  if (fs.existsSync(rootEnv)) {
    require('dotenv').config({ path: rootEnv });
  } else {
    require('dotenv').config();
  }
} catch (e) {
  console.warn('dotenv not found; continuing without .env');
}

// Initialize blockchain recovery before starting server
const { recoverPendingBatches } = require('./blockchain');
const { ensureContractDeployed } = require('./blockchain/ensureContract');

const app = express();

// CORS with credentials for auth cookie
const FRONTEND_URL = process.env.FRONTEND_URL || 'https://osint-search-y2fx.onrender.com';
const ALLOWED_ORIGINS = FRONTEND_URL.split(',').map(s => s.trim()).filter(Boolean);
const ORIGINS = ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS : ['http://localhost:3000', 'http://127.0.0.1:3000'];

app.use(cors({
  origin: (origin, cb) => {
    if (!origin) return cb(null, true);
    if (ORIGINS.includes(origin)) return cb(null, true);
    if (process.env.NODE_ENV !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)(:\d+)?$/i.test(origin)) {
      return cb(null, true);
    }
    return cb(new Error('Not allowed by CORS'));
  },
  credentials: true,
  methods: ['GET', 'POST', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Cookie', 'cookie'],
}));

app.use(cookieParser());
app.use(bodyParser.json());

// Global Security Headers
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  next();
});

// Crash guards
process.on('uncaughtException', (err) => { console.error('Uncaught exception:', err); });
process.on('unhandledRejection', (reason) => { console.error('Unhandled rejection:', reason); });

// Mount Clean API Sub-Routers
const authRouter = require('./auth/routes/auth');
const searchRouter = require('./api/search');
const ingestRouter = require('./api/ingest');
const reportRouter = require('./api/report');
const gatewayRouter = require('./gateway/routes/gatewayRoutes');
const adminRouter = require('./api/admin');
const aiRouter = require('./api/ai');
const { touchHeartbeat } = require('./services/sessionTracker');

// Heartbeat rate limiter: max 1 heartbeat per session per 5 seconds
const heartbeatLimiter = new Map();
function heartbeatRateLimit(req, res, next) {
  const { sessionId } = req.body || {};
  if (!sessionId) return next();
  const now = Date.now();
  const last = heartbeatLimiter.get(sessionId);
  if (last && now - last < 5000) {
    return res.status(429).json({ error: 'Heartbeat rate limit exceeded' });
  }
  heartbeatLimiter.set(sessionId, now);
  // Evict stale entries every 100 requests
  if (heartbeatLimiter.size > 100) {
    for (const [k, v] of heartbeatLimiter) {
      if (now - v > 30000) heartbeatLimiter.delete(k);
    }
  }
  next();
}

// Session ID format: sess_<timestamp>_<5-char alphanumeric>
const SESSION_ID_PATTERN = /^sess_\d{10,13}_[a-z0-9]{5}$/;

app.use('/api/auth', authRouter);
app.use('/api', searchRouter); // Mounts /api/search, /api/telegram-page
app.use('/api/v1', ingestRouter); // Mounts /api/v1/range, /api/v1/breaches, /api/v1/ingest
app.use('/api', reportRouter); // Mounts /api/download
app.use('/api/gateway', gatewayRouter); // Mounts /api/gateway/register
app.use('/api/admin', adminRouter); // Mounts BreachShield Admin Control API
app.use('/api', aiRouter); // Mounts /api/ai and /api/blockchain routes

// Website User Session Heartbeat
app.post('/api/session/heartbeat', heartbeatRateLimit, (req, res) => {
  const { sessionId, currentPage } = req.body || {};
  if (!sessionId || !SESSION_ID_PATTERN.test(sessionId)) {
    return res.status(400).json({ error: 'Invalid sessionId format' });
  }
  const updated = touchHeartbeat(sessionId, currentPage);
  res.json({ success: true, active: Boolean(updated) });
});

// Health and Diagnostics Endpoints
app.get('/health', (req, res) => {
  res.json({ ok: true, service: 'node-backend', time: Date.now() });
});

app.get('/api/auth/ping', (req, res) => {
  res.json({ ok: true, origin: req.headers.origin || null });
});

// WebSocket Server for Android Gateway Relay
const { setupGatewayWebSocket, closeGatewayWebSocket } = require('./gateway/gatewayWs');
const { closePool } = require('./auth/db');
const server = http.createServer(app);
setupGatewayWebSocket(server);

const PORT = Number(process.env.PORT || 5000);

async function startServer(port = PORT) {
  if (process.env.NODE_ENV !== 'test') {
    try {
      await ensureContractDeployed();
    } catch (err) {
      console.error('[STARTUP] Blockchain contract setup warning:', err.message || err);
      if (process.env.NODE_ENV === 'production') {
        throw err;
      }
    }
  }

  return new Promise((resolve) => {
    server.listen(port, '0.0.0.0', () => {
      console.log(`OSINT backend running on port ${port}`);
      console.log(`Gateway WebSocket relay active at ws://0.0.0.0:${port}/ws/gateway`);
      console.log('Auto-ingest stores breach metadata only; raw threat data is never persisted to disk.');
      console.log('CORS allowed origins:', ALLOWED_ORIGINS.length ? ALLOWED_ORIGINS.join(', ') : '(localhost:3000 default)');
      if (process.env.NODE_ENV !== 'test') {
        recoverPendingBatches().catch((err) => {
          console.error('[STARTUP] Blockchain batch recovery warning:', err.message || err);
        });
      }
      resolve(server);
    });
  });
}

/** Gracefully release network and database resources. */
async function stopServer() {
  closeGatewayWebSocket(server);
  if (server.listening) {
    await new Promise((resolve) => server.close(() => resolve()));
  }
  await closePool();
}

if (require.main === module) {
  startServer(PORT).catch(err => {
    console.error('[STARTUP] Blockchain setup failed:', err);
    process.exit(1);
  });
}

module.exports = { app, server, startServer, stopServer };
