const http = require('http');
const config = require('./config');
const { createApp } = require('./app');
const { migrate } = require('./db/migrate');
const { pool } = require('./db/pool');
const realtime = require('./lib/realtime');
const trips = require('./services/trips');
const jobs = require('./services/jobs');

async function main() {
  await migrate();
  const app = createApp();
  const server = http.createServer(app);
  realtime.init(server, { canJoinTrip: (tripId, userId) => trips.canJoinRoom(pool, Number(tripId), userId) });
  jobs.startJobs();
  server.listen(config.port, () => {
    console.log(`DreamPath API listening on http://localhost:${config.port} (M-Pesa mode: ${config.mpesa.mode})`);
  });
}

main().catch((err) => { console.error(err); process.exit(1); });
