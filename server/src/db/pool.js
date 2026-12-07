const { Pool, types } = require('pg');
const config = require('../config');

// BIGINT / COUNT / SUM come back as strings by default; all our values fit in a JS number.
types.setTypeParser(20, (v) => parseInt(v, 10));

const pool = new Pool({ connectionString: config.databaseUrl, max: 10 });

// Hosted databases (Neon, for example) close idle connections when they go to sleep. Without this handler
// Node treats that as an uncaught error and stops the whole server. The pool simply opens a new connection
// the next time it is needed.
pool.on('error', (err) => { console.warn('Database connection dropped, will reconnect:', err.message); });

const query = (text, params) => pool.query(text, params);

/** Run fn inside a transaction. fn receives a client with .query(). */
async function withTx(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, withTx };
