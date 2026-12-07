process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL || 'postgresql://dreampath:dreampath@localhost:5432/dreampath_test';
process.env.JWT_SECRET = 'test-secret';
process.env.OSRM_ENABLED = 'false';
process.env.MPESA_MODE = 'simulate';
process.env.MPESA_SIMULATE_DELAY_MS = '0';
process.env.MPESA_CALLBACK_SECRET = 'test-callback-secret';
process.env.UPLOAD_DIR = require('path').join(require('os').tmpdir(), 'dreampath-test-uploads');
