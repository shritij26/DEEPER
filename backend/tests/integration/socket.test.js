const http = require('http');
const { io: createClient } = require('socket.io-client');
const createApp = require('../../src/app');
const prisma = require('../../src/config/prisma');
const { initSocketServer } = require('../../src/sockets');
const { clearAllTimers, finalizeRound } = require('../../src/services/multiplayerService');
const authService = require('../../src/services/authService');

process.env.NODE_ENV = 'test';

let server;
let port;
const createdUserIds = [];
const createdRoomCodes = [];

beforeAll((done) => {
  const app = createApp();
  server = http.createServer(app);
  initSocketServer(server);
  server.listen(0, () => {
    port = server.address().port;
    done();
  });
});

afterAll(async () => {
  clearAllTimers();
  if (createdRoomCodes.length > 0) {
    await prisma.gameRoom.deleteMany({ where: { code: { in: createdRoomCodes } } });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await prisma.$disconnect();
  await new Promise((resolve) => server.close(resolve));
});

const connectSocket = (token) =>
  new Promise((resolve, reject) => {
    const socket = createClient(`http://127.0.0.1:${port}`, {
      auth: { token },
      transports: ['websocket'],
      forceNew: true,
    });
    socket.once('connect', () => resolve(socket));
    socket.once('connect_error', reject);
  });

const emitAck = (socket, event, payload) =>
  new Promise((resolve) => {
    socket.emit(event, payload, resolve);
  });

describe('Socket.IO Real-Time Multiplayer Arena', () => {
  test('2 players create, join, start, receive synced question, submit & score idempotently', async () => {
    const ts = Date.now();
    const u1 = await authService.register({
      username: `sockA_${ts.toString(36)}`,
      email: `sockA_${ts}@test.deeper`,
      password: 'TestPassword123!',
    });
    const u2 = await authService.register({
      username: `sockB_${ts.toString(36)}`,
      email: `sockB_${ts}@test.deeper`,
      password: 'TestPassword123!',
    });
    createdUserIds.push(u1.user.id, u2.user.id);

    const s1 = await connectSocket(u1.token);
    const s2 = await connectSocket(u2.token);

    try {
      const created = await emitAck(s1, 'room:create', {
        name: 'Socket Arena Test',
        maxPlayers: 2,
        roundCount: 5,
        roundDurationSec: 20,
      });
      expect(created.ok).toBe(true);
      const code = created.room.code;
      createdRoomCodes.push(code);

      const joined = await emitAck(s2, 'room:join', { roomCode: code });
      expect(joined.ok).toBe(true);
      expect(joined.room.players).toHaveLength(2);

      const ready = await emitAck(s2, 'room:ready', { roomCode: code, isReady: true });
      expect(ready.ok).toBe(true);

      const q1Promise = new Promise((resolve) => s1.once('game:question', resolve));
      const q2Promise = new Promise((resolve) => s2.once('game:question', resolve));
      const roundEndedPromise = new Promise((resolve) => s1.once('game:round-ended', resolve));

      const started = await emitAck(s1, 'room:start', { roomCode: code });
      expect(started.ok).toBe(true);

      const [q1, q2] = await Promise.all([q1Promise, q2Promise]);
      expect(q1.roundId).toBe(q2.roundId);
      expect(q1.prompt).toBe(q2.prompt);

      // Submit valid answer for player 1 + duplicate attempt simultaneously
      const [sub1a, sub1b] = await Promise.all([
        emitAck(s1, 'game:submit-answer', {
          roomCode: code,
          roundId: q1.roundId,
          answer: '',
          skip: true,
        }),
        emitAck(s1, 'game:submit-answer', {
          roomCode: code,
          roundId: q1.roundId,
          answer: '',
          skip: true,
        }),
      ]);
      const okCount = [sub1a.ok, sub1b.ok].filter(Boolean).length;
      expect(okCount).toBe(1);

      // Player 2 submits -> round closes automatically!
      const sub2 = await emitAck(s2, 'game:submit-answer', {
        roomCode: code,
        roundId: q2.roundId,
        answer: '',
        skip: true,
      });
      expect(sub2.ok).toBe(true);
      expect(sub2.result.roundClosed).toBe(true);

      const ended = await roundEndedPromise;
      expect(ended.roundId).toBe(q1.roundId);
      expect(ended.submissions).toHaveLength(2);

      // Calling finalizeRound again is strictly idempotent (returns null)
      const secondFinalize = await finalizeRound(code, started.room.session.id, q1.roundId);
      expect(secondFinalize).toBeNull();
    } finally {
      s1.disconnect();
      s2.disconnect();
    }
  });
});

