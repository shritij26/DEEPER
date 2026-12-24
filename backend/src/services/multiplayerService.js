const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');
const { SCORING, RARITY_VERSION } = require('../config/constants');
const { generateRoomCode } = require('../utils/roomCode');
const { seededShuffle } = require('../utils/dates');
const { validateAnswerAgainstDictionary } = require('../algorithms/normalize');
const { scoreIntrinsicAnswer, scoreSubmissionPool, getRarityTier } = require('../algorithms/rarity');
const { loadQuestionDictionary } = require('./answerCache');
const { recordUnrecognizedAnswer } = require('../repositories/questionRepository');
const { applyGameRewardsTx } = require('./xpService');
const { emitToRoom } = require('../sockets/socketEmitter');
const {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} = require('../utils/errors');

// Server-side timers keyed by roundId. Source of truth is ALWAYS GameRound.endsAt in PostgreSQL.
const roundTimers = new Map();
const transitionTimers = new Map();

const clearRoundTimer = (roundId) => {
  const timer = roundTimers.get(roundId);
  if (timer) {
    clearTimeout(timer);
    roundTimers.delete(roundId);
  }
};

const clearTransitionTimer = (sessionId) => {
  const timer = transitionTimers.get(sessionId);
  if (timer) {
    clearTimeout(timer);
    transitionTimers.delete(sessionId);
  }
};

const clearAllTimers = () => {
  for (const t of roundTimers.values()) clearTimeout(t);
  for (const t of transitionTimers.values()) clearTimeout(t);
  roundTimers.clear();
  transitionTimers.clear();
};

const serializeRoom = async (roomCodeOrId, { byId = false } = {}) => {
  const room = await prisma.gameRoom.findUnique({
    where: byId ? { id: roomCodeOrId } : { code: roomCodeOrId.toUpperCase() },
    include: {
      players: {
        where: { leftAt: null },
        orderBy: { joinedAt: 'asc' },
        include: {
          user: {
            select: {
              id: true,
              username: true,
              profile: { select: { avatarId: true, displayName: true, level: true, xp: true } },
            },
          },
        },
      },
      session: {
        include: {
          rounds: {
            orderBy: { roundNumber: 'asc' },
            include: {
              question: {
                select: { id: true, prompt: true, category: true, difficulty: true },
              },
              submissions: {
                select: {
                  id: true,
                  userId: true,
                  rawAnswer: true,
                  normalizedAnswer: true,
                  isValid: true,
                  isSkipped: true,
                  rarityScore: true,
                  pointsEarned: true,
                  submittedAt: true,
                },
              },
            },
          },
          scores: {
            orderBy: [{ rank: 'asc' }, { totalPoints: 'desc' }],
            include: {
              user: {
                select: {
                  id: true,
                  username: true,
                  profile: { select: { avatarId: true, displayName: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!room) return null;

  const now = new Date();
  const activeRound = room.session?.rounds?.find((r) => r.status === 'ACTIVE') || null;
  const lastCompletedRound = [...(room.session?.rounds || [])]
    .reverse()
    .find((r) => r.status === 'COMPLETED') || null;

  return {
    id: room.id,
    code: room.code,
    name: room.name,
    hostId: room.hostId,
    hasPassword: Boolean(room.passwordHash),
    maxPlayers: room.maxPlayers,
    roundCount: room.roundCount,
    roundDurationSec: room.roundDurationSec,
    status: room.status,
    createdAt: room.createdAt,
    players: room.players.map((p) => ({
      id: p.id,
      userId: p.userId,
      username: p.user.username,
      displayName: p.displayName || p.user.profile?.displayName || p.user.username,
      avatarId: p.user.profile?.avatarId || 'orbit-violet',
      level: p.user.profile?.level || 1,
      isReady: p.isReady,
      isHost: p.isHost,
      isConnected: p.isConnected,
      joinedAt: p.joinedAt,
    })),
    session: room.session
      ? {
          id: room.session.id,
          status: room.session.status,
          currentRoundNumber: room.session.currentRoundNumber,
          totalRounds: room.session.totalRounds,
          roundDurationSec: room.session.roundDurationSec,
          startedAt: room.session.startedAt,
          completedAt: room.session.completedAt,
          serverNow: now.toISOString(),
          activeRound: activeRound
            ? {
                roundId: activeRound.id,
                roundNumber: activeRound.roundNumber,
                prompt: activeRound.question.prompt,
                category: activeRound.question.category,
                difficulty: activeRound.question.difficulty,
                startedAt: activeRound.startedAt,
                endsAt: activeRound.endsAt,
                remainingMs: activeRound.endsAt
                  ? Math.max(0, new Date(activeRound.endsAt).getTime() - now.getTime())
                  : 0,
                submittedUserIds: activeRound.submissions.map((s) => s.userId),
              }
            : null,
          lastRoundResult:
            room.status === 'IN_PROGRESS' && lastCompletedRound && !activeRound
              ? {
                  roundId: lastCompletedRound.id,
                  roundNumber: lastCompletedRound.roundNumber,
                  prompt: lastCompletedRound.question.prompt,
                  category: lastCompletedRound.question.category,
                  submissions: lastCompletedRound.submissions.map((s) => ({
                    userId: s.userId,
                    rawAnswer: s.rawAnswer,
                    isValid: s.isValid,
                    isSkipped: s.isSkipped,
                    rarityScore: s.rarityScore || 0,
                    pointsEarned: s.pointsEarned || 0,
                    tier: getRarityTier(s.rarityScore || 0),
                  })),
                }
              : null,
          rounds:
            room.status === 'FINISHED'
              ? room.session.rounds.map((r) => ({
                  roundNumber: r.roundNumber,
                  prompt: r.question.prompt,
                  category: r.question.category,
                  submissions: r.submissions.map((s) => ({
                    userId: s.userId,
                    rawAnswer: s.rawAnswer,
                    isValid: s.isValid,
                    isSkipped: s.isSkipped,
                    rarityScore: s.rarityScore || 0,
                    pointsEarned: s.pointsEarned || 0,
                    tier: getRarityTier(s.rarityScore || 0),
                  })),
                }))
              : undefined,
          leaderboard: room.session.scores.map((s) => ({
            userId: s.userId,
            username: s.user.username,
            displayName: s.user.profile?.displayName || s.user.username,
            avatarId: s.user.profile?.avatarId || 'orbit-violet',
            totalPoints: s.totalPoints,
            correctCount: s.correctCount,
            averageRarity: s.averageRarity,
            rank: s.rank,
            isWinner: s.isWinner,
            xpEarned: s.xpEarned,
          })),
        }
      : null,
  };
};

const createRoom = async (user, { name, maxPlayers = 4, roundCount = 5, roundDurationSec = 25, password = '', displayName }) => {
  const safeMax = Math.min(SCORING.MAX_ROOM_PLAYERS, Math.max(SCORING.MIN_ROOM_PLAYERS, Number(maxPlayers)));
  if (!SCORING.ALLOWED_ROOM_ROUNDS.includes(Number(roundCount))) {
    throw new BadRequestError('Round count must be 5 or 7.');
  }
  if (!SCORING.ALLOWED_ROOM_DURATIONS.includes(Number(roundDurationSec))) {
    throw new BadRequestError('Round duration must be 20 or 25 seconds.');
  }

  let code = generateRoomCode(6);
  for (let i = 0; i < 6; i += 1) {
    const existing = await prisma.gameRoom.findUnique({ where: { code } });
    if (!existing) break;
    code = generateRoomCode(6);
  }

  const passwordHash = password && password.trim() ? await bcrypt.hash(password.trim(), 10) : null;
  const effectiveName = displayName?.trim() || user.profile?.displayName || user.username;

  const room = await prisma.gameRoom.create({
    data: {
      code,
      name: name.trim(),
      hostId: user.id,
      passwordHash,
      maxPlayers: safeMax,
      roundCount: Number(roundCount),
      roundDurationSec: Number(roundDurationSec),
      status: 'WAITING',
      players: {
        create: {
          userId: user.id,
          displayName: effectiveName,
          isHost: true,
          isReady: true,
          isConnected: true,
        },
      },
    },
  });

  return serializeRoom(room.code);
};

const listActivePublicRooms = async () => {
  const rooms = await prisma.gameRoom.findMany({
    where: {
      status: 'WAITING',
      passwordHash: null,
    },
    orderBy: { createdAt: 'desc' },
    take: 12,
    include: {
      players: { where: { leftAt: null }, select: { id: true } },
      host: { select: { username: true, profile: { select: { displayName: true } } } },
    },
  });

  return rooms.map((r) => ({
    code: r.code,
    name: r.name,
    hostName: r.host.profile?.displayName || r.host.username,
    playerCount: r.players.length,
    maxPlayers: r.maxPlayers,
    roundCount: r.roundCount,
    roundDurationSec: r.roundDurationSec,
    createdAt: r.createdAt,
  }));
};

const joinRoom = async (user, { roomCode, password = '', displayName }) => {
  const code = String(roomCode || '').trim().toUpperCase();
  const effectiveName = displayName?.trim() || user.profile?.displayName || user.username;

  await prisma.$transaction(async (tx) => {
    const room = await tx.gameRoom.findUnique({
      where: { code },
      include: { players: { where: { leftAt: null } } },
    });

    if (!room) {
      throw new NotFoundError(`No room found with code "${code}".`, 'ROOM_NOT_FOUND');
    }

    // Check if user is already an active participant (e.g. page refresh / reconnect)
    const alreadyInRoom = room.players.find((p) => p.userId === user.id);
    if (alreadyInRoom) {
      await tx.roomPlayer.update({
        where: { id: alreadyInRoom.id },
        data: { isConnected: true },
      });
      return room;
    }

    if (room.status !== 'WAITING') {
      throw new ConflictError('This match has already started or ended.', 'ROOM_NOT_WAITING');
    }

    if (room.players.length >= room.maxPlayers || room.players.length >= SCORING.MAX_ROOM_PLAYERS) {
      throw new ConflictError('This room is already at full capacity.', 'ROOM_FULL');
    }

    if (room.passwordHash) {
      if (!password || !password.trim()) {
        throw new ForbiddenError('This room requires a password to join.', 'ROOM_PASSWORD_REQUIRED');
      }
      const matches = await bcrypt.compare(password.trim(), room.passwordHash);
      if (!matches) {
        throw new ForbiddenError('Incorrect room password.', 'INVALID_ROOM_PASSWORD');
      }
    }

    // Upsert handles previously-left players rejoining while room is waiting
    await tx.roomPlayer.upsert({
      where: { roomId_userId: { roomId: room.id, userId: user.id } },
      update: {
        leftAt: null,
        isConnected: true,
        isReady: false,
        isHost: false,
        displayName: effectiveName,
        joinedAt: new Date(),
      },
      create: {
        roomId: room.id,
        userId: user.id,
        displayName: effectiveName,
        isHost: false,
        isReady: false,
        isConnected: true,
      },
    });

    return room;
  });

  const payload = await serializeRoom(code);
  emitToRoom(code, 'room:player-joined', {
    room: payload,
    userId: user.id,
    username: user.username,
  });
  emitToRoom(code, 'room:updated', { room: payload });
  return payload;
};

const getRoomState = async (roomCode, userId) => {
  const room = await serializeRoom(roomCode);
  if (!room) {
    throw new NotFoundError('Room not found.', 'ROOM_NOT_FOUND');
  }
  const isMember = room.players.some((p) => p.userId === userId);
  if (!isMember && room.status !== 'WAITING') {
    throw new ForbiddenError('You are not a participant in this room.');
  }
  return room;
};

const setPlayerReady = async (userId, roomCode, isReady) => {
  const code = roomCode.toUpperCase();
  const room = await prisma.gameRoom.findUnique({ where: { code } });
  if (!room) throw new NotFoundError('Room not found.');
  if (room.status !== 'WAITING') {
    throw new ConflictError('Cannot change ready state after game has started.');
  }

  const membership = await prisma.roomPlayer.findUnique({
    where: { roomId_userId: { roomId: room.id, userId } },
  });
  if (!membership || membership.leftAt) {
    throw new ForbiddenError('You are not in this room.');
  }

  await prisma.roomPlayer.update({
    where: { id: membership.id },
    data: { isReady: Boolean(isReady) },
  });

  const payload = await serializeRoom(code);
  emitToRoom(code, 'room:updated', { room: payload });
  return payload;
};

const kickPlayer = async (hostUserId, roomCode, targetUserId) => {
  const code = roomCode.toUpperCase();
  const room = await prisma.gameRoom.findUnique({ where: { code } });
  if (!room) throw new NotFoundError('Room not found.');
  if (room.hostId !== hostUserId) {
    throw new ForbiddenError('Only the host can remove players.');
  }
  if (room.status !== 'WAITING') {
    throw new ConflictError('Cannot remove players during an active match.');
  }
  if (targetUserId === hostUserId) {
    throw new BadRequestError('Host cannot remove themselves. Use Leave Room instead.');
  }

  await prisma.roomPlayer.updateMany({
    where: { roomId: room.id, userId: targetUserId, leftAt: null },
    data: { leftAt: new Date(), isConnected: false, isReady: false },
  });

  const payload = await serializeRoom(code);
  emitToRoom(code, 'room:player-left', {
    room: payload,
    userId: targetUserId,
    kicked: true,
  });
  emitToRoom(code, 'room:updated', { room: payload });
  return payload;
};

const leaveRoom = async (userId, roomCode) => {
  const code = roomCode.toUpperCase();
  const result = await prisma.$transaction(async (tx) => {
    const room = await tx.gameRoom.findUnique({
      where: { code },
      include: { players: { where: { leftAt: null }, orderBy: { joinedAt: 'asc' } } },
    });
    if (!room) throw new NotFoundError('Room not found.');

    const leaving = room.players.find((p) => p.userId === userId);
    if (!leaving) return { left: false, roomCancelled: false };

    await tx.roomPlayer.update({
      where: { id: leaving.id },
      data: { leftAt: new Date(), isConnected: false, isReady: false },
    });

    const remaining = room.players.filter((p) => p.userId !== userId);
    if (remaining.length === 0 && room.status === 'WAITING') {
      await tx.gameRoom.update({
        where: { id: room.id },
        data: { status: 'CANCELLED' },
      });
      return { left: true, roomCancelled: true };
    }

    if (room.hostId === userId && remaining.length > 0) {
      const nextHost = remaining[0];
      await tx.gameRoom.update({
        where: { id: room.id },
        data: { hostId: nextHost.userId },
      });
      await tx.roomPlayer.update({
        where: { id: nextHost.id },
        data: { isHost: true, isReady: true },
      });
    }

    return { left: true, roomCancelled: false };
  });

  const payload = await serializeRoom(code);
  if (result.left && payload) {
    emitToRoom(code, 'room:player-left', {
      room: payload,
      userId,
      kicked: false,
    });
    emitToRoom(code, 'room:updated', { room: payload });
  }
  return payload;
};

const setPlayerConnectionStatus = async (userId, roomCode, isConnected) => {
  const code = roomCode.toUpperCase();
  const room = await prisma.gameRoom.findUnique({ where: { code } });
  if (!room) return null;

  await prisma.roomPlayer.updateMany({
    where: { roomId: room.id, userId, leftAt: null },
    data: { isConnected },
  });

  const payload = await serializeRoom(code);
  if (payload) {
    emitToRoom(code, 'room:updated', { room: payload });
  }
  return payload;
};

const scheduleRoundTimer = (roomCode, sessionId, roundId, endsAt) => {
  clearRoundTimer(roundId);
  const delay = Math.max(200, new Date(endsAt).getTime() - Date.now() + 250);
  const timer = setTimeout(() => {
    finalizeRound(roomCode, sessionId, roundId).catch((err) => {
      console.error('[Multiplayer] Timer finalization error:', err);
    });
  }, delay);
  if (timer.unref) timer.unref();
  roundTimers.set(roundId, timer);
};

const emitQuestionStart = async (roomCode, round) => {
  const now = new Date();
  emitToRoom(roomCode, 'game:question', {
    roundId: round.id,
    roundNumber: round.roundNumber,
    prompt: round.question.prompt,
    category: round.question.category,
    difficulty: round.question.difficulty,
    startedAt: round.startedAt,
    endsAt: round.endsAt,
    serverNow: now.toISOString(),
    remainingMs: Math.max(0, new Date(round.endsAt).getTime() - now.getTime()),
  });
  emitToRoom(roomCode, 'game:timer-sync', {
    roundId: round.id,
    endsAt: round.endsAt,
    serverNow: now.toISOString(),
  });
};

const startGame = async (hostUserId, roomCode) => {
  const code = roomCode.toUpperCase();
  const now = new Date();

  const started = await prisma.$transaction(async (tx) => {
    const room = await tx.gameRoom.findUnique({
      where: { code },
      include: { players: { where: { leftAt: null } } },
    });

    if (!room) throw new NotFoundError('Room not found.');
    if (room.hostId !== hostUserId) {
      throw new ForbiddenError('Only the host can start the match.', 'HOST_ONLY');
    }
    if (room.status !== 'WAITING') {
      throw new ConflictError('Match has already been started.', 'GAME_ALREADY_STARTED');
    }
    if (room.players.length < SCORING.MIN_ROOM_PLAYERS) {
      throw new BadRequestError('At least 2 explorers are required to launch the match.', 'NOT_ENOUGH_PLAYERS');
    }

    // Atomic status lock prevents double-start race condition
    const locked = await tx.gameRoom.updateMany({
      where: { id: room.id, status: 'WAITING' },
      data: { status: 'IN_PROGRESS' },
    });
    if (locked.count === 0) {
      throw new ConflictError('Match is already starting.', 'GAME_ALREADY_STARTED');
    }

    const activeQuestions = await tx.question.findMany({
      where: { isActive: true },
      select: { id: true, category: true },
      orderBy: { id: 'asc' },
    });

    if (activeQuestions.length < room.roundCount) {
      throw new BadRequestError('Not enough active questions available.');
    }

    const shuffled = seededShuffle(activeQuestions, `mp:${room.id}:${now.getTime()}`);
    const picked = [];
    const seenCats = new Set();
    for (const q of shuffled) {
      if (picked.length >= room.roundCount) break;
      if (!seenCats.has(q.category)) {
        picked.push(q);
        seenCats.add(q.category);
      }
    }
    for (const q of shuffled) {
      if (picked.length >= room.roundCount) break;
      if (!picked.some((p) => p.id === q.id)) picked.push(q);
    }

    const session = await tx.gameSession.create({
      data: {
        mode: 'MULTIPLAYER',
        roomId: room.id,
        status: 'ACTIVE',
        currentRoundNumber: 1,
        totalRounds: room.roundCount,
        roundDurationSec: room.roundDurationSec,
        startedAt: now,
      },
    });

    const firstEndsAt = new Date(now.getTime() + room.roundDurationSec * 1000);
    let firstRound = null;
    for (let i = 0; i < picked.length; i += 1) {
      const r = await tx.gameRound.create({
        data: {
          sessionId: session.id,
          roundNumber: i + 1,
          questionId: picked[i].id,
          status: i === 0 ? 'ACTIVE' : 'PENDING',
          startedAt: i === 0 ? now : null,
          endsAt: i === 0 ? firstEndsAt : null,
        },
        include: {
          question: { select: { id: true, prompt: true, category: true, difficulty: true } },
        },
      });
      if (i === 0) firstRound = r;
    }

    for (const p of room.players) {
      await tx.score.create({
        data: {
          sessionId: session.id,
          userId: p.userId,
          totalPoints: 0,
          correctCount: 0,
          averageRarity: 0,
          rank: 1,
          isWinner: false,
          xpEarned: 0,
        },
      });
    }

    return { room, session, firstRound };
  });

  const payload = await serializeRoom(code);
  emitToRoom(code, 'game:started', { room: payload, sessionId: started.session.id });
  emitToRoom(code, 'room:updated', { room: payload });
  await emitQuestionStart(code, started.firstRound);
  scheduleRoundTimer(code, started.session.id, started.firstRound.id, started.firstRound.endsAt);

  return payload;
};

/**
 * Idempotently closes and scores a multiplayer round, then advances to the next round or finishes the match.
 */
const finalizeRound = async (roomCode, sessionId, roundId, { transitionDelayMs = 8000 } = {}) => {
  const code = roomCode.toUpperCase();
  clearRoundTimer(roundId);
  const now = new Date();

  const result = await prisma.$transaction(async (tx) => {
    // Atomic idempotency guard: only one caller can transition ACTIVE -> SCORING
    const locked = await tx.gameRound.updateMany({
      where: { id: roundId, status: 'ACTIVE' },
      data: { status: 'SCORING' },
    });
    if (locked.count === 0) {
      return null;
    }

    const round = await tx.gameRound.findUnique({
      where: { id: roundId },
      include: {
        question: { select: { id: true, prompt: true, category: true } },
        session: {
          include: {
            room: { include: { players: { where: { leftAt: null } } } },
            rounds: { orderBy: { roundNumber: 'asc' } },
          },
        },
        submissions: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                profile: { select: { displayName: true, avatarId: true } },
              },
            },
          },
        },
      },
    });

    if (!round) return null;

    // Ensure non-submitting active players have a skipped submission row
    const submittedIds = new Set(round.submissions.map((s) => s.userId));
    const roomPlayers = round.session.room?.players || [];
    for (const p of roomPlayers) {
      if (!submittedIds.has(p.userId)) {
        await tx.submission.upsert({
          where: { roundId_userId: { roundId, userId: p.userId } },
          update: {},
          create: {
            roundId,
            questionId: round.questionId,
            userId: p.userId,
            rawAnswer: '',
            normalizedAnswer: '',
            isValid: false,
            isSkipped: true,
            rarityScore: 0,
            pointsEarned: 0,
            submittedAt: now,
          },
        });
      }
    }

    const allSubs = await tx.submission.findMany({
      where: { roundId },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            profile: { select: { displayName: true, avatarId: true } },
          },
        },
      },
    });

    // Score multiplayer pool deterministically using INTRINSIC rarity (never player frequency)
    const scored = scoreSubmissionPool(allSubs);
    const scoredMap = new Map(scored.map((s) => [s.id, s]));

    for (const s of scored) {
      await tx.submission.update({
        where: { id: s.id },
        data: {
          rarityScore: s.rarityScore,
          rarityTier: s.rarityTier,
          intrinsicPoints: s.intrinsicPoints,
          pointsEarned: s.pointsEarned,
          rarityVersion: RARITY_VERSION,
        },
      });
    }

    await tx.gameRound.update({
      where: { id: roundId },
      data: { status: 'COMPLETED', completedAt: now },
    });

    // Recompute cumulative session standings from all completed submissions (idempotent)
    const allSessionSubs = await tx.submission.findMany({
      where: { round: { sessionId } },
    });

    const statsByUser = new Map();
    for (const p of roomPlayers) {
      statsByUser.set(p.userId, { totalPoints: 0, correctCount: 0, raritySum: 0, totalAnswers: 0, highestRarity: 0 });
    }
    for (const s of allSessionSubs) {
      const st = statsByUser.get(s.userId) || { totalPoints: 0, correctCount: 0, raritySum: 0, totalAnswers: 0, highestRarity: 0 };
      st.totalPoints += s.pointsEarned || 0;
      st.totalAnswers += 1;
      if (s.isValid && !s.isSkipped) {
        st.correctCount += 1;
        st.raritySum += s.rarityScore || 0;
        st.highestRarity = Math.max(st.highestRarity, s.rarityScore || 0);
      }
      statsByUser.set(s.userId, st);
    }

    const rankingArray = [...statsByUser.entries()].map(([userId, st]) => ({
      userId,
      ...st,
      averageRarity: st.correctCount > 0 ? Math.round((st.raritySum / st.correctCount) * 10) / 10 : 0,
    }));
    rankingArray.sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.averageRarity !== a.averageRarity) return b.averageRarity - a.averageRarity;
      return b.correctCount - a.correctCount;
    });

    const topScore = rankingArray[0]?.totalPoints ?? 0;

    for (let i = 0; i < rankingArray.length; i += 1) {
      const row = rankingArray[i];
      await tx.score.upsert({
        where: { sessionId_userId: { sessionId, userId: row.userId } },
        update: {
          totalPoints: row.totalPoints,
          correctCount: row.correctCount,
          averageRarity: row.averageRarity,
          rank: i + 1,
          isWinner: false,
        },
        create: {
          sessionId,
          userId: row.userId,
          totalPoints: row.totalPoints,
          correctCount: row.correctCount,
          averageRarity: row.averageRarity,
          rank: i + 1,
          isWinner: false,
        },
      });
    }

    const nextRound = round.session.rounds.find((r) => r.roundNumber === round.roundNumber + 1);
    const isFinalRound = !nextRound;

    let finishedRewards = null;
    if (isFinalRound) {
      const winnerDepth = Math.round(topScore / SCORING.FRONTEND_COMPAT_SCALE);
      const lockSession = await tx.gameSession.updateMany({
        where: { id: sessionId, status: 'ACTIVE' },
        data: { status: 'COMPLETED', completedAt: now, finalDepth: winnerDepth },
      });
      if (lockSession.count > 0 && round.session.roomId) {
        await tx.gameRoom.update({
          where: { id: round.session.roomId },
          data: { status: 'FINISHED' },
        });

        finishedRewards = [];
        for (let i = 0; i < rankingArray.length; i += 1) {
          const row = rankingArray[i];
          const isWinner = i === 0 && (topScore > 0 || rankingArray.length > 0);
          const reward = await applyGameRewardsTx(tx, {
            userId: row.userId,
            mode: 'MULTIPLAYER',
            totalScore: row.totalPoints,
            correctCount: row.correctCount,
            totalAnswers: row.totalAnswers,
            raritySum: row.raritySum,
            highestRarity: row.highestRarity,
            isWinner,
          });
          const totalXp = reward.xpEarned + reward.achievementBonusXp;

          await tx.score.update({
            where: { sessionId_userId: { sessionId, userId: row.userId } },
            data: { isWinner, xpEarned: totalXp },
          });

          await tx.gameHistory.upsert({
            where: { userId_sessionId: { userId: row.userId, sessionId } },
            update: {},
            create: {
              userId: row.userId,
              sessionId,
              mode: 'MULTIPLAYER',
              score: row.totalPoints,
              averageRarity: row.averageRarity,
              correctCount: row.correctCount,
              totalRounds: round.session.totalRounds,
              rank: i + 1,
              isWinner,
              xpEarned: totalXp,
              playedAt: now,
            },
          });

          finishedRewards.push({
            userId: row.userId,
            xpEarned: totalXp,
            newlyUnlocked: reward.newlyUnlocked,
          });
        }
      }
    }

    const roundResultsPayload = {
      roundId: round.id,
      roundNumber: round.roundNumber,
      prompt: round.question.prompt,
      category: round.question.category,
      isFinalRound,
      submissions: allSubs.map((sub) => {
        const sc = scoredMap.get(sub.id);
        return {
          userId: sub.userId,
          username: sub.user.username,
          displayName: sub.user.profile?.displayName || sub.user.username,
          avatarId: sub.user.profile?.avatarId || 'orbit-violet',
          rawAnswer: sub.rawAnswer,
          isValid: sub.isValid,
          isSkipped: sub.isSkipped,
          rarityScore: sc?.rarityScore ?? 0,
          pointsEarned: sc?.pointsEarned ?? 0,
          tier: sc?.tier || getRarityTier(0),
        };
      }),
    };

    return {
      roundResultsPayload,
      isFinalRound,
      nextRoundId: nextRound?.id || null,
      nextRoundNumber: nextRound?.roundNumber || null,
      roundDurationSec: round.session.roundDurationSec,
      finishedRewards,
    };
  });

  if (!result) return null;

  const updatedRoom = await serializeRoom(code);
  emitToRoom(code, 'game:round-ended', {
    ...result.roundResultsPayload,
    leaderboard: updatedRoom?.session?.leaderboard || [],
    nextRoundNumber: result.nextRoundNumber,
    nextRoundInMs: result.isFinalRound ? 0 : transitionDelayMs,
  });
  emitToRoom(code, 'game:score-updated', {
    leaderboard: updatedRoom?.session?.leaderboard || [],
  });

  if (result.isFinalRound) {
    clearTransitionTimer(sessionId);
    emitToRoom(code, 'game:finished', {
      room: updatedRoom,
      winner: updatedRoom?.session?.leaderboard?.[0] || null,
      leaderboard: updatedRoom?.session?.leaderboard || [],
      rewards: result.finishedRewards || [],
    });
    return updatedRoom;
  }

  // Schedule next round activation
  clearTransitionTimer(sessionId);
  const activateNext = async () => {
    transitionTimers.delete(sessionId);
    const startNow = new Date();
    const endsAt = new Date(startNow.getTime() + result.roundDurationSec * 1000);
    const nextRound = await prisma.$transaction(async (tx) => {
      const locked = await tx.gameRound.updateMany({
        where: { id: result.nextRoundId, status: 'PENDING' },
        data: { status: 'ACTIVE', startedAt: startNow, endsAt },
      });
      if (locked.count === 0) return null;
      await tx.gameSession.update({
        where: { id: sessionId },
        data: { currentRoundNumber: result.nextRoundNumber },
      });
      return tx.gameRound.findUnique({
        where: { id: result.nextRoundId },
        include: {
          question: { select: { id: true, prompt: true, category: true, difficulty: true } },
        },
      });
    });

    if (nextRound) {
      await emitQuestionStart(code, nextRound);
      scheduleRoundTimer(code, sessionId, nextRound.id, nextRound.endsAt);
    }
  };

  if (transitionDelayMs <= 0) {
    await activateNext();
  } else {
    const timer = setTimeout(() => {
      activateNext().catch((err) => console.error('[Multiplayer] Next round error:', err));
    }, transitionDelayMs);
    if (timer.unref) timer.unref();
    transitionTimers.set(sessionId, timer);
  }

  return updatedRoom;
};

const submitMultiplayerAnswer = async (userId, { roomCode, roundId, answer = '', skip = false }) => {
  const code = String(roomCode || '').trim().toUpperCase();
  const now = new Date();
  let unrecognizedPayload = null;

  const outcome = await prisma.$transaction(async (tx) => {
    const room = await tx.gameRoom.findUnique({
      where: { code },
      include: {
        players: { where: { leftAt: null } },
        session: true,
      },
    });

    if (!room) throw new NotFoundError('Room not found.');
    const isMember = room.players.some((p) => p.userId === userId);
    if (!isMember) throw new ForbiddenError('You are not a member of this room.');
    if (room.status !== 'IN_PROGRESS' || !room.session) {
      throw new ConflictError('No active match in this room.');
    }

    const round = await tx.gameRound.findUnique({
      where: { id: roundId },
      select: {
        id: true,
        sessionId: true,
        questionId: true,
        status: true,
        endsAt: true,
      },
    });

    if (!round || round.sessionId !== room.session.id) {
      throw new NotFoundError('Round not found in this match.');
    }
    if (round.status !== 'ACTIVE') {
      throw new ConflictError('Round has already closed.', 'ROUND_CLOSED');
    }

    if (round.endsAt && now.getTime() > new Date(round.endsAt).getTime() + 1500) {
      throw new ConflictError('Time has expired for this round.', 'ROUND_EXPIRED');
    }

    const existingSub = await tx.submission.findUnique({
      where: { roundId_userId: { roundId, userId } },
    });
    if (existingSub) {
      throw new ConflictError('You already submitted an answer for this round.', 'DUPLICATE_SUBMISSION');
    }

    const isEffectivelySkipped = skip || !String(answer || '').trim();
    let match = {
      isValid: false,
      validationStatus: 'SKIPPED',
      matchType: 'SKIPPED',
      wasCorrected: false,
      confidence: 0,
      normalizedInput: '',
      canonicalAnswer: null,
      matchedAnswer: null,
      rejectionReason: null,
      retryAllowed: false,
      errorCode: null,
    };

    if (!isEffectivelySkipped) {
      const cached = await loadQuestionDictionary(round.questionId);
      if (cached?.dict) {
        match = validateAnswerAgainstDictionary(answer, cached.dict);
      } else {
        match = {
          ...match,
          validationStatus: 'INVALID',
          matchType: 'UNRECOGNIZED',
          rejectionReason: 'No validated answer bank available for this question.',
          retryAllowed: true,
          errorCode: 'INVALID_ANSWER',
        };
      }
    }

    const intrinsic = scoreIntrinsicAnswer({
      isValid: match.isValid,
      isSkipped: isEffectivelySkipped,
      intrinsicRarityScore:
        typeof match.matchedAnswer?.intrinsicRarityScore === 'number'
          ? match.matchedAnswer.intrinsicRarityScore
          : 25,
      pointValue:
        typeof match.matchedAnswer?.pointValue === 'number'
          ? match.matchedAnswer.pointValue
          : null,
    });

    await tx.submission.create({
      data: {
        roundId,
        questionId: round.questionId,
        userId,
        rawAnswer: isEffectivelySkipped ? '' : String(answer).trim().slice(0, 120),
        normalizedAnswer: match.normalizedInput || '',
        acceptedAnswerId: match.matchedAnswer?.acceptedAnswerId || null,
        canonicalAnswerId: match.matchedAnswer?.canonicalAnswerId || null,
        wasCorrected: Boolean(match.wasCorrected),
        correctionConfidence: match.confidence || 0,
        validationStatus: isEffectivelySkipped ? 'SKIPPED' : match.validationStatus,
        rejectionReason: match.rejectionReason || null,
        isValid: match.isValid,
        isSkipped: isEffectivelySkipped,
        rarityScore: intrinsic.rarityScore,
        rarityTier: intrinsic.rarityTier,
        intrinsicPoints: intrinsic.intrinsicPoints,
        pointsEarned: intrinsic.pointsEarned,
        rarityVersion: RARITY_VERSION,
        submittedAt: now,
      },
    });

    if (!isEffectivelySkipped && !match.isValid && match.normalizedInput && match.validationStatus !== 'AMBIGUOUS') {
      unrecognizedPayload = {
        questionId: round.questionId,
        rawText: String(answer).trim(),
        normalizedText: match.normalizedInput,
      };
    }

    const totalSubs = await tx.submission.count({ where: { roundId } });
    const allSubmitted = totalSubs >= room.players.length;

    return {
      sessionId: room.session.id,
      totalSubs,
      totalPlayers: room.players.length,
      allSubmitted,
      isSkipped: isEffectivelySkipped,
    };
  });

  if (unrecognizedPayload) {
    recordUnrecognizedAnswer(unrecognizedPayload).catch(() => {});
  }

  emitToRoom(code, 'game:answer-received', {
    roundId,
    userId,
    submittedCount: outcome.totalSubs,
    totalPlayers: outcome.totalPlayers,
  });

  if (outcome.allSubmitted) {
    await finalizeRound(code, outcome.sessionId, roundId);
  }

  return {
    accepted: true,
    roundId,
    submittedCount: outcome.totalSubs,
    totalPlayers: outcome.totalPlayers,
    roundClosed: outcome.allSubmitted,
  };
};

module.exports = {
  serializeRoom,
  createRoom,
  listActivePublicRooms,
  joinRoom,
  getRoomState,
  setPlayerReady,
  kickPlayer,
  leaveRoom,
  setPlayerConnectionStatus,
  startGame,
  submitMultiplayerAnswer,
  finalizeRound,
  clearAllTimers,
};

