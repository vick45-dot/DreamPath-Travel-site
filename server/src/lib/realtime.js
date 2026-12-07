const jwt = require('jsonwebtoken');
const config = require('../config');

let io = null;

/** Attach Socket.IO. Clients authenticate with their JWT and join a trip room they belong to. */
function init(httpServer, { canJoinTrip }) {
  const { Server } = require('socket.io');
  io = new Server(httpServer, { cors: { origin: config.corsOrigin } });
  io.use((socket, next) => {
    try {
      const payload = jwt.verify(socket.handshake.auth && socket.handshake.auth.token, config.jwtSecret);
      socket.userId = payload.sub;
      next();
    } catch (_) {
      next(new Error('unauthorised'));
    }
  });
  io.on('connection', (socket) => {
    socket.join(`user:${socket.userId}`);
    socket.on('trip:join', async (tripId, ack) => {
      const ok = await canJoinTrip(tripId, socket.userId).catch(() => false);
      if (ok) socket.join(`trip:${tripId}`);
      if (typeof ack === 'function') ack(ok);
    });
    socket.on('trip:leave', (tripId) => socket.leave(`trip:${tripId}`));
  });
  return io;
}

const toTrip = (tripId, event, payload = {}) => io && io.to(`trip:${tripId}`).emit(event, { tripId, ...payload });
const toUser = (userId, event, payload = {}) => io && io.to(`user:${userId}`).emit(event, payload);

module.exports = { init, toTrip, toUser };
