const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const errorHandler = require('./middleware/error');
const misc = require('./routes/misc');

function createApp() {
  const app = express();
  app.set('trust proxy', config.trustProxy);
  app.use(helmet({
    // OpenStreetMap requires a Referer on tile requests, so send the site's origin (and nothing more) to other sites.
    referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        fontSrc: ["'self'", 'data:'],
        imgSrc: ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org', 'https://*.tile.openstreetmap.org'],
        connectSrc: ["'self'", 'ws:', 'wss:'],
      },
    },
  }));
  app.use(cors({ origin: config.corsOrigin }));
  // Photo uploads arrive as base64 JSON, so that one route gets a larger body limit. Everything else stays small.
  app.use('/api/listings/:id/image', express.json({ limit: '4mb' }));
  app.use(express.json({ limit: '100kb' }));
  fs.mkdirSync(config.uploadDir, { recursive: true });
  app.use('/uploads', express.static(config.uploadDir, {
    maxAge: '30d', immutable: true, index: false, dotfiles: 'ignore',
    setHeaders: (res) => { res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Cross-Origin-Resource-Policy', 'same-site'); },
  }));

  if (config.env !== 'test') {
    app.use('/api', rateLimit({ windowMs: 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));
  }
  const authLimiter = config.env === 'test'
    ? (_req, _res, next) => next()
    : rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false, message: { error: 'Too many attempts. Wait a few minutes and try again.' } });

  app.get('/api/health', (_req, res) => res.json({ ok: true, demo: config.demo, mpesa_mode: config.mpesa.mode }));
  app.use('/api/auth', authLimiter, require('./routes/auth'));
  app.use('/api/trips', require('./routes/trips'));
  app.use('/api/join', misc.join);
  app.use('/api', misc.pay);
  app.use('/api/listings', misc.listings);
  app.use('/api/vendor', misc.vendor);
  app.use('/api/admin', misc.admin);
  app.use('/api/notifications', misc.notifications);
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found' }));

  const dist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(dist)) {
    app.use(express.static(dist, { index: false, maxAge: '1h' }));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
