const realtime = require('../lib/realtime');

/** Store an in-app notification. A repeated dedupeKey is ignored, so reminders are sent once. */
async function notify(db, { userId, tripId = null, kind, body, dedupeKey = null }) {
  const res = await db.query(
    `INSERT INTO notifications (user_id, trip_id, kind, body, dedupe_key)
     VALUES ($1,$2,$3,$4,$5) ON CONFLICT (dedupe_key) DO NOTHING RETURNING notification_id`,
    [userId, tripId, kind, body, dedupeKey]
  );
  if (res.rowCount) realtime.toUser(userId, 'notification', { kind, body, tripId });
  return res.rowCount > 0;
}

async function systemMessage(db, groupId, body) {
  if (!groupId) return;
  await db.query('INSERT INTO group_messages (group_id, is_system, body) VALUES ($1, TRUE, $2)', [groupId, body]);
}

module.exports = { notify, systemMessage };
