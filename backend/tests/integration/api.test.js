const request = require('supertest');
const createApp = require('../../src/app');
const prisma = require('../../src/config/prisma');
const { clearAllTimers } = require('../../src/services/multiplayerService');

process.env.NODE_ENV = 'test';

const app = createApp();

const makeEmail = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}@test.deeper`;
const makeUsername = (prefix) => `${prefix}_${Math.random().toString(36).slice(2, 8)}`;

const createdUserIds = [];
const createdRoomCodes = [];

afterAll(async () => {
  clearAllTimers();
  if (createdRoomCodes.length > 0) {
    await prisma.gameRoom.deleteMany({ where: { code: { in: createdRoomCodes } } });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  }
  await prisma.$disconnect();
});

const registerUser = async (prefix) => {
  const email = makeEmail(prefix);
  const username = makeUsername(prefix);
  const res = await request(app)
    .post('/api/auth/register')
    .send({ username, email, password: 'TestPassword123!' });
  expect(res.status).toBe(201);
  createdUserIds.push(res.body.data.user.id);
  return { user: res.body.data.user, token: res.body.data.token, email, username };
};

describe('DEEPER Backend API Integration Tests', () => {
  test('GET /api/health returns connected database', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.data.database).toBe('connected');
  });

  test('Auth: register, duplicate rejection, login, protected route, authorization', async () => {
    const { token, email, username } = await registerUser('auth');

    // Duplicate email rejected
    const dup = await request(app)
      .post('/api/auth/register')
      .send({ username: makeUsername('dup'), email, password: 'TestPassword123!' });
    expect(dup.status).toBe(409);

    // Protected route without token rejected
    const unauth = await request(app).get('/api/dashboard');
    expect(unauth.status).toBe(401);

    // Admin route forbidden for normal user
    const forbidden = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', `Bearer ${token}`);
    expect(forbidden.status).toBe(403);

    // Login works
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email, password: 'TestPassword123!' });
    expect(login.status).toBe(200);
    expect(login.body.data.user.username).toBe(username);
  });

  test('Daily Dive: start, submit, duplicate submission prevention, completion & replay block', async () => {
    const { token } = await registerUser('daily');

    const startRes = await request(app)
      .post('/api/daily/start')
      .set('Authorization', `Bearer ${token}`);
    expect(startRes.status).toBe(201);
    let session = startRes.body.data;
    expect(session.totalRounds).toBe(7);

    // Attempt duplicate submission on round 1 simultaneously
    const firstRound = session.activeRound;
    const [r1a, r1b] = await Promise.all([
      request(app)
        .post('/api/daily/submit')
        .set('Authorization', `Bearer ${token}`)
        .send({ sessionId: session.sessionId, roundId: firstRound.roundId, skip: true }),
      request(app)
        .post('/api/daily/submit')
        .set('Authorization', `Bearer ${token}`)
        .send({ sessionId: session.sessionId, roundId: firstRound.roundId, skip: true }),
    ]);

    const statuses = [r1a.status, r1b.status].sort();
    expect(statuses).toEqual([200, 409]);

    const okRes = r1a.status === 200 ? r1a : r1b;
    session = okRes.body.data.session;

    // Complete remaining 6 rounds
    for (let i = 0; i < 6; i += 1) {
      const round = session.activeRound;
      const res = await request(app)
        .post('/api/daily/submit')
        .set('Authorization', `Bearer ${token}`)
        .send({ sessionId: session.sessionId, roundId: round.roundId, skip: true });
      expect(res.status).toBe(200);
      session = res.body.data.session;
    }

    expect(session.status).toBe('COMPLETED');

    // Replay blocked
    const replay = await request(app)
      .post('/api/daily/start')
      .set('Authorization', `Bearer ${token}`);
    expect(replay.status).toBe(409);
    expect(replay.body.error.code).toBe('DAILY_ALREADY_COMPLETED');

    // Results accessible to owner, forbidden to another user
    const other = await registerUser('snooper');
    const snoop = await request(app)
      .get(`/api/daily/results/${session.sessionId}`)
      .set('Authorization', `Bearer ${other.token}`);
    expect(snoop.status).toBe(403);

    const ownResults = await request(app)
      .get(`/api/daily/results/${session.sessionId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(ownResults.status).toBe(200);
    expect(ownResults.body.data.rounds).toHaveLength(7);
  });

  test('Multiplayer Rooms: capacity enforcement, password validation, host-only start', async () => {
    const host = await registerUser('host');
    const p2 = await registerUser('p2');
    const p3 = await registerUser('p3');

    const createRes = await request(app)
      .post('/api/rooms')
      .set('Authorization', `Bearer ${host.token}`)
      .send({
        name: 'Capacity Test Room',
        maxPlayers: 2,
        roundCount: 5,
        roundDurationSec: 20,
        password: 'orbit',
      });
    expect(createRes.status).toBe(201);
    const code = createRes.body.data.room.code;
    createdRoomCodes.push(code);

    // Wrong password rejected
    const badPw = await request(app)
      .post('/api/rooms/join')
      .set('Authorization', `Bearer ${p2.token}`)
      .send({ roomCode: code, password: 'wrong' });
    expect(badPw.status).toBe(403);

    // Correct password succeeds
    const join2 = await request(app)
      .post('/api/rooms/join')
      .set('Authorization', `Bearer ${p2.token}`)
      .send({ roomCode: code, password: 'orbit' });
    expect(join2.status).toBe(200);

    // Room full rejects 3rd player
    const join3 = await request(app)
      .post('/api/rooms/join')
      .set('Authorization', `Bearer ${p3.token}`)
      .send({ roomCode: code, password: 'orbit' });
    expect(join3.status).toBe(409);
    expect(join3.body.error.code).toBe('ROOM_FULL');

    // Non-host cannot start
    const nonHostStart = await request(app)
      .post(`/api/rooms/${code}/start`)
      .set('Authorization', `Bearer ${p2.token}`);
    expect(nonHostStart.status).toBe(403);

    // Concurrent host start requests: only one succeeds
    const [s1, s2] = await Promise.all([
      request(app).post(`/api/rooms/${code}/start`).set('Authorization', `Bearer ${host.token}`),
      request(app).post(`/api/rooms/${code}/start`).set('Authorization', `Bearer ${host.token}`),
    ]);
    expect([s1.status, s2.status].sort()).toEqual([200, 409]);
  });

  test('Leaderboard returns paginated real entries', async () => {
    const res = await request(app).get('/api/leaderboard?period=all-time&page=1&limit=5');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data.entries)).toBe(true);
    expect(res.body.data.pagination.page).toBe(1);
    expect(res.body.data.entries.length).toBeLessThanOrEqual(5);
  });
});

