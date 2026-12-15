const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');

const supabaseConfig = require('./config/supabase');
const { createAuthMiddleware } = require('./middleware/auth');
const { createHealthRouter } = require('./routes/health');
const { createAuthRouter } = require('./routes/auth');
const { createPublicRouter } = require('./routes/public');
const { createStudentRouter } = require('./routes/student');
const { createStaffRouter } = require('./routes/staff');
const { createAdminRouter } = require('./routes/admin');

function createApp(deps = {}) {
  const getPublicClient = deps.getPublicClient || supabaseConfig.getPublicClient;
  const getAdminClient = deps.getAdminClient || supabaseConfig.getAdminClient;
  const isConfigured = deps.isConfigured || supabaseConfig.isSupabaseConfigured;
  const rootDir = deps.rootDir || path.resolve(__dirname, '..');

  const app = express();
  app.set('trust proxy', 1);

  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com', 'https://cdnjs.cloudflare.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'https://cdnjs.cloudflare.com'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'"]
        }
      }
    })
  );

  const allowedOrigins = (process.env.ALLOWED_ORIGIN || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
          return cb(null, true);
        }
        return cb(new Error('Origin not allowed by CORS'));
      },
      credentials: false
    })
  );

  app.use(express.json({ limit: '256kb' }));

  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many authentication attempts. Please try again shortly.' }
  });

  const publicFormLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many submissions from this IP. Please try again later.' }
  });

  const { requireAuth, requireRole } = createAuthMiddleware({ getAdminClient, isConfigured });

  // API Routes
  app.use('/api/health', createHealthRouter({ isConfigured }));
  app.use('/api/auth', authLimiter, createAuthRouter({ getPublicClient, getAdminClient, isConfigured, requireAuth }));
  app.use('/api/public/contact', publicFormLimiter);
  app.use('/api/public/admissions', publicFormLimiter);
  app.use('/api/public', createPublicRouter({ getPublicClient, getAdminClient, isConfigured }));
  app.use('/api/student', createStudentRouter({ getAdminClient, requireAuth, requireRole }));
  app.use('/api/staff', createStaffRouter({ getAdminClient, requireAuth, requireRole }));
  app.use('/api/admin', createAdminRouter({ getAdminClient, requireAuth, requireRole }));

  // 404 handler for unknown API endpoints
  app.use('/api', (req, res) => {
    res.status(404).json({ error: `API endpoint not found: ${req.method} ${req.originalUrl}` });
  });

  // Never expose backend source, config, tests, or schema files via static server
  const blockedPrefixes = ['/server', '/supabase', '/tests', '/api', '/node_modules'];
  const blockedExact = new Set(['/.env', '/.env.example', '/.gitignore', '/package.json', '/package-lock.json', '/vercel.json']);
  app.use((req, res, next) => {
    const reqPath = req.path.toLowerCase();
    if (blockedExact.has(reqPath) || blockedPrefixes.some((p) => reqPath === p || reqPath.startsWith(`${p}/`))) {
      return res.status(404).send('Not found');
    }
    return next();
  });

  app.use(express.static(rootDir, { extensions: ['html'] }));

  // Global error handler
  app.use((err, req, res, _next) => {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.status(400).json({ error: 'File is too large. Maximum allowed size is 8 MB.' });
    }
    if (err.message === 'Origin not allowed by CORS') {
      return res.status(403).json({ error: err.message });
    }
    if (process.env.NODE_ENV !== 'test') {
      console.error('[API Error]', err);
    }
    return res.status(err.status || 500).json({
      error: process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message || 'Internal server error'
    });
  });

  return app;
}

module.exports = { createApp };
