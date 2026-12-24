const { Server } = require('socket.io');
const env = require('../config/env');
const prisma = require('../config/prisma');
const { verifyJwt } = require('../middleware/auth');
const { setIo, emitToRoom } = require('./socketEmitter');
const multiplayerService = require('../services/multiplayerService');

const parseCookieToken = (cookieHeader = '') => {
  const parts = cookieHeader.split(';');
  for (const part of parts) {
    const [k, ...v] = part.trim().split('=');
    if (k === 'deeper_token') return decodeURIComponent(v.join('='));
  }
  return null;
};

const safeAck = (ack, payload) => {
  if (typeof ack === 'function') {
    ack(payload);
  }
};

const initSocketServer = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: env.corsOrigins,
      credentials: true,
      methods: ['GET', 'POST'],
    },
    pingTimeout: 20000,
    pingInterval: 10000,
  });

  setIo(io);

  // Socket authentication middleware
  io.use(async (socket, next) => {
    try {
      const authToken =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization?.startsWith('Bearer ')
          ? socket.handshake.headers.authorization.slice(7).trim()
          : null) ||
        parseCookieToken(socket.handshake.headers?.cookie);

      if (!authToken) {
        return next(new Error('AUTH_REQUIRED'));
      }

      const payload = verifyJwt(authToken);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: {
          id: true,
          username: true,
          role: true,
          profile: { select: { displayName: true, avatarId: true, level: true } },
        },
      });
      if (!user) return next(new Error('USER_NOT_FOUND'));

      socket.user = user;
      socket.activeRooms = new Set();
      return next();
    } catch {
      return next(new Error('INVALID_TOKEN'));
    }
  });

  io.on('connection', (socket) => {
    const user = socket.user;

    socket.on('room:create', async (payload, ack) => {
      try {
        const room = await multiplayerService.createRoom(user, payload || {});
        const channel = `room:${room.code}`;
        socket.join(channel);
        socket.activeRooms.add(room.code);
        socket.emit('room:created', { room });
        safeAck(ack, { ok: true, room });
      } catch (err) {
        socket.emit('game:error', { code: err.code || 'ROOM_CREATE_FAILED', message: err.message });
        safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('room:join', async (payload, ack) => {
      try {
        const code = String(payload?.roomCode || '').trim().toUpperCase();
        const room = await multiplayerService.joinRoom(user, payload || {});
        const channel = `room:${code}`;
        socket.join(channel);
        socket.activeRooms.add(code);
        socket.emit('room:joined', { room });
        safeAck(ack, { ok: true, room });
      } catch (err) {
        socket.emit('game:error', { code: err.code || 'ROOM_JOIN_FAILED', message: err.message });
        safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('room:reconnect', async (payload, ack) => {
      try {
        const code = String(payload?.roomCode || '').trim().toUpperCase();
        const room = await multiplayerService.getRoomState(code, user.id);
        const isMember = room.players.some((p) => p.userId === user.id);
        if (!isMember) {
          return safeAck(ack, { ok: false, error: { code: 'NOT_MEMBER', message: 'You are not in this room.' } });
        }
        socket.join(`room:${code}`);
        socket.activeRooms.add(code);
        const updated = await multiplayerService.setPlayerConnectionStatus(user.id, code, true);
        socket.emit('room:joined', { room: updated });
        if (updated?.session?.activeRound) {
          socket.emit('game:timer-sync', {
            roundId: updated.session.activeRound.roundId,
            endsAt: updated.session.activeRound.endsAt,
            serverNow: updated.session.serverNow,
          });
        }
        return safeAck(ack, { ok: true, room: updated });
      } catch (err) {
        return safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('room:ready', async (payload, ack) => {
      try {
        const code = String(payload?.roomCode || '').trim().toUpperCase();
        const room = await multiplayerService.setPlayerReady(user.id, code, Boolean(payload?.isReady));
        safeAck(ack, { ok: true, room });
      } catch (err) {
        socket.emit('game:error', { code: err.code || 'READY_FAILED', message: err.message });
        safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('room:kick', async (payload, ack) => {
      try {
        const code = String(payload?.roomCode || '').trim().toUpperCase();
        const room = await multiplayerService.kickPlayer(user.id, code, payload?.targetUserId);
        safeAck(ack, { ok: true, room });
      } catch (err) {
        socket.emit('game:error', { code: err.code || 'KICK_FAILED', message: err.message });
        safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('room:leave', async (payload, ack) => {
      try {
        const code = String(payload?.roomCode || '').trim().toUpperCase();
        socket.leave(`room:${code}`);
        socket.activeRooms.delete(code);
        const room = await multiplayerService.leaveRoom(user.id, code);
        safeAck(ack, { ok: true, room });
      } catch (err) {
        safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('room:start', async (payload, ack) => {
      try {
        const code = String(payload?.roomCode || '').trim().toUpperCase();
        const room = await multiplayerService.startGame(user.id, code);
        safeAck(ack, { ok: true, room });
      } catch (err) {
        socket.emit('game:error', { code: err.code || 'START_FAILED', message: err.message });
        safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('game:submit-answer', async (payload, ack) => {
      try {
        const result = await multiplayerService.submitMultiplayerAnswer(user.id, {
          roomCode: payload?.roomCode,
          roundId: payload?.roundId,
          answer: payload?.answer,
          skip: Boolean(payload?.skip),
        });
        safeAck(ack, { ok: true, result });
      } catch (err) {
        socket.emit('game:error', { code: err.code || 'SUBMIT_FAILED', message: err.message });
        safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('game:request-state', async (payload, ack) => {
      try {
        const code = String(payload?.roomCode || '').trim().toUpperCase();
        const room = await multiplayerService.getRoomState(code, user.id);
        socket.join(`room:${code}`);
        socket.activeRooms.add(code);
        if (room.session?.activeRound) {
          emitToRoom(code, 'game:timer-sync', {
            roundId: room.session.activeRound.roundId,
            endsAt: room.session.activeRound.endsAt,
            serverNow: room.session.serverNow,
          });
        }
        safeAck(ack, { ok: true, room });
      } catch (err) {
        safeAck(ack, { ok: false, error: { code: err.code, message: err.message } });
      }
    });

    socket.on('disconnect', async () => {
      const rooms = [...socket.activeRooms];
      for (const code of rooms) {
        try {
          await multiplayerService.setPlayerConnectionStatus(user.id, code, false);
        } catch {
          // ignore disconnect cleanup error
        }
      }
    });
  });

  return io;
};

module.exports = { initSocketServer };

