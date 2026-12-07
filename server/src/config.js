require('dotenv').config();

const env = process.env.NODE_ENV || 'development';
const jwtSecret = process.env.JWT_SECRET || 'dev-only-secret-change-me';
if (env === 'production' && jwtSecret === 'dev-only-secret-change-me') {
  throw new Error('JWT_SECRET must be set in production');
}

module.exports = {
  env,
  port: Number(process.env.PORT || 4000),
  databaseUrl: process.env.DATABASE_URL || 'postgresql://dreampath:dreampath@localhost:5432/dreampath',
  jwtSecret,
  jwtTtl: process.env.JWT_TTL || '7d',
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  // How many proxies sit between visitors and the app. Hosts such as Render put several in front, and this
  // number decides which address the rate limiter treats as the visitor's own.
  trustProxy: Number(process.env.TRUST_PROXY || 1),
  // Demo mode shows one-click demo logins on the sign-in screen. Turn it off in a real deployment.
  demo: process.env.DEMO_MODE ? process.env.DEMO_MODE === 'true' : env !== 'production',
  mpesa: {
    // 'simulate' confirms payments locally without calling Safaricom. 'daraja' calls the Daraja sandbox.
    mode: process.env.MPESA_MODE || 'simulate',
    simulateDelayMs: Number(process.env.MPESA_SIMULATE_DELAY_MS ?? 3500),
    baseUrl: process.env.MPESA_BASE_URL || 'https://sandbox.safaricom.co.ke',
    consumerKey: process.env.MPESA_CONSUMER_KEY || '',
    consumerSecret: process.env.MPESA_CONSUMER_SECRET || '',
    shortcode: process.env.MPESA_SHORTCODE || '174379',
    passkey: process.env.MPESA_PASSKEY || '',
    callbackBase: process.env.MPESA_CALLBACK_BASE || '',
    callbackSecret: process.env.MPESA_CALLBACK_SECRET || 'change-me-callback-secret',
    initiatorName: process.env.MPESA_INITIATOR_NAME || '',
    initiatorPassword: process.env.MPESA_INITIATOR_PASSWORD || '',
    certPath: process.env.MPESA_CERT_PATH || '',
    b2cShortcode: process.env.MPESA_B2C_SHORTCODE || '600978',
  },
  osrm: {
    enabled: process.env.OSRM_ENABLED !== 'false',
    url: process.env.OSRM_URL || 'https://router.project-osrm.org',
    timeoutMs: Number(process.env.OSRM_TIMEOUT_MS || 2500),
  },
  uploadDir: process.env.UPLOAD_DIR || require('path').join(__dirname, '..', 'uploads'),
  jobsEveryMs: Number(process.env.JOBS_EVERY_MS || 60000),
};
