const prisma = require('../config/prisma');
const { SCORING, RARITY_VERSION } = require('../config/constants');
const { getUtcDateKey, seededShuffle } = require('../utils/dates');
const { validateAnswerAgainstDictionary } = require('../algorithms/normalize');
const { scoreIntrinsicAnswer, getRarityTier } = require('../algorithms/rarity');
const { loadQuestionDictionary } = require('./answerCache');
const { recordUnrecognizedAnswer } = require('../repositories/questionRepository');
const { applyGameRewardsTx } = require('./xpService');
const { BadRequestError, ConflictError, ForbiddenError, NotFoundError } = require('../utils/errors');

/**
 * Ensures today's UTC DailyChallenge exists and returns it.
 * All users on the same UTC date receive the exact same 7 questions.
 */
const getOrCreateTodayChallenge = async (dateKey = getUtcDateKey()) => {
  const existing = await prisma.dailyChallenge.findUnique({ where: { dateKey } });
  if (existing) return existing;

  const activeQuestions = await prisma.question.findMany({
    where: { isActive: true },
    select: { id: true, category: true },
    orderBy: { id: 'asc' },
  });

  if (activeQuestions.length < SCORING.DEFAULT_DAILY_ROUNDS) {
    throw new BadRequestError('Insufficient active questions to generate Daily Dive.');
  }

  // Prefer category diversity for daily dive
  const shuffled = seededShuffle(activeQuestions, `daily:${dateKey}`);
  const picked = [];
  const usedCategories = new Set();
  for (const q of shuffled) {
    if (picked.length >= SCORING.DEFAULT_DAILY_ROUNDS) break;
    if (!usedCategories.has(q.category)) {
      picked.push(q);
      usedCategories.add(q.category);
    }
  }
  for (const q of shuffled) {
    if (picked.length >= SCORING.DEFAULT_DAILY_ROUNDS) break;
    if (!picked.some((p) => p.id === q.id)) picked.push(q);
  }

  try {
    return await prisma.dailyChallenge.create({
      data: {
        dateKey,
        questionIds: picked.map((q) => q.id),
      },
    });
  } catch (err) {
    // Handle concurrent creation race condition
    if (err.code === 'P2002') {
      return prisma.dailyChallenge.findUnique({ where: { dateKey } });
    }
    throw err;
  }
};

const getTodayOverview = async (userId) => {
  const dateKey = getUtcDateKey();
  const challenge = await getOrCreateTodayChallenge(dateKey);

  const [participation, totalParticipants] = await Promise.all([
    prisma.dailyParticipation.findUnique({
      where: { challengeId_userId: { challengeId: challenge.id, userId } },
      select: {
        id: true,
        sessionId: true,
        status: true,
        totalScore: true,
        averageRarity: true,
        correctCount: true,
        xpEarned: true,
        startedAt: true,
        completedAt: true,
      },
    }),
    prisma.dailyParticipation.count({ where: { challengeId: challenge.id } }),
  ]);

  return {
    dateKey,
    timezone: 'UTC',
    challengeId: challenge.id,
    totalRounds: challenge.questionIds.length,
    roundDurationSec: SCORING.DEFAULT_DAILY_DURATION_SEC,
    totalParticipants,
    participation,
    status: participation ? participation.status : 'AVAILABLE',
    rarityRule:
      'Daily Dive rarity is calculated deterministically using curated intrinsic answer rarity (v2-intrinsic). Submission frequency never alters an answer’s rarity tier or points.',
  };
};

/**
 * Intrinsic rarity scoring for a validated Daily Dive answer.
 * Player submission counts are NEVER used as an input.
 */
const scoreDailyIntrinsic = ({ match, isSkipped }) => {
  if (!match || !match.isValid || isSkipped) {
    return scoreIntrinsicAnswer({ isValid: false, isSkipped: true });
  }
  return scoreIntrinsicAnswer({
    isValid: true,
    isSkipped: false,
    intrinsicRarityScore:
      typeof match.matchedAnswer?.intrinsicRarityScore === 'number'
        ? match.matchedAnswer.intrinsicRarityScore
        : 25,
    pointValue:
      typeof match.matchedAnswer?.pointValue === 'number'
        ? match.matchedAnswer.pointValue
        : null,
  });
};

/**
 * Formats an active Daily Dive session payload for recovery/rendering.
 * Never exposes acceptedAnswers list to the client!
 */
const serializeActiveSession = async (sessionId, userId) => {
  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: {
      dailyChallenge: true,
      dailyParticipation: true,
      rounds: {
        orderBy: { roundNumber: 'asc' },
        include: {
          question: {
            select: {
              id: true,
              prompt: true,
              category: true,
              difficulty: true,
            },
          },
          submissions: {
            where: { userId },
            select: {
              id: true,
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
    },
  });

  if (!session || session.mode !== 'DAILY') {
    throw new NotFoundError('Daily Dive session not found.');
  }

  if (!session.dailyParticipation || session.dailyParticipation.userId !== userId) {
    throw new ForbiddenError('You do not have access to this game session.');
  }

  const now = new Date();
  const roundsSummary = session.rounds.map((r) => {
    const sub = r.submissions[0] || null;
    return {
      roundId: r.id,
      roundNumber: r.roundNumber,
      status: r.status,
      category: r.question.category,
      difficulty: r.question.difficulty,
      prompt: r.status !== 'PENDING' ? r.question.prompt : null,
      startedAt: r.startedAt,
      endsAt: r.endsAt,
      completedAt: r.completedAt,
      submission: sub
        ? {
            rawAnswer: sub.rawAnswer,
            isValid: sub.isValid,
            isSkipped: sub.isSkipped,
            rarityScore: sub.rarityScore,
            pointsEarned: sub.pointsEarned,
            tier: getRarityTier(sub.rarityScore || 0),
          }
        : null,
    };
  });

  const activeRound = session.rounds.find((r) => r.status === 'ACTIVE') || null;
  const totalScore = session.rounds.reduce(
    (sum, r) => sum + (r.submissions[0]?.pointsEarned || 0),
    0
  );

  return {
    sessionId: session.id,
    dateKey: session.dailyChallenge?.dateKey,
    status: session.status,
    currentRoundNumber: session.currentRoundNumber,
    totalRounds: session.totalRounds,
    roundDurationSec: session.roundDurationSec,
    serverNow: now.toISOString(),
    totalScore,
    activeRound: activeRound
      ? {
          roundId: activeRound.id,
          roundNumber: activeRound.roundNumber,
          questionId: activeRound.question.id,
          prompt: activeRound.question.prompt,
          category: activeRound.question.category,
          difficulty: activeRound.question.difficulty,
          startedAt: activeRound.startedAt,
          endsAt: activeRound.endsAt,
          remainingMs: activeRound.endsAt
            ? Math.max(0, new Date(activeRound.endsAt).getTime() - now.getTime())
            : 0,
        }
      : null,
    rounds: roundsSummary,
  };
};

/**
 * Automatically expires timed-out active rounds (server-authoritative timer).
 */
const advanceExpiredRoundIfNeeded = async (sessionId, userId) => {
  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: {
      dailyParticipation: true,
      rounds: {
        orderBy: { roundNumber: 'asc' },
        include: { submissions: { where: { userId } } },
      },
    },
  });

  if (!session || session.status !== 'ACTIVE') return session;
  if (!session.dailyParticipation || session.dailyParticipation.userId !== userId) return session;

  const activeRound = session.rounds.find((r) => r.status === 'ACTIVE');
  if (!activeRound || !activeRound.endsAt) return session;

  const now = new Date();
  if (now.getTime() > new Date(activeRound.endsAt).getTime() + 1000) {
    await prisma.$transaction(async (tx) => {
      // Idempotently mark round completed only if still ACTIVE
      const updated = await tx.gameRound.updateMany({
        where: { id: activeRound.id, status: 'ACTIVE' },
        data: { status: 'COMPLETED', completedAt: now },
      });
      if (updated.count === 0) return;

      const hasSub = await tx.submission.findUnique({
        where: { roundId_userId: { roundId: activeRound.id, userId } },
      });

      if (!hasSub) {
        await tx.submission.create({
          data: {
            roundId: activeRound.id,
            questionId: activeRound.questionId,
            userId,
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

      await activateNextOrCompleteDailyTx(tx, sessionId, userId, activeRound.roundNumber, now);
    });
  }
  return session;
};

const activateNextOrCompleteDailyTx = async (tx, sessionId, userId, justCompletedRoundNum, now = new Date()) => {
  const session = await tx.gameSession.findUnique({
    where: { id: sessionId },
    include: {
      dailyChallenge: true,
      dailyParticipation: true,
      rounds: {
        orderBy: { roundNumber: 'asc' },
        include: { submissions: { where: { userId } } },
      },
    },
  });

  if (!session || session.status === 'COMPLETED') return { completed: true };

  const nextRound = session.rounds.find((r) => r.roundNumber === justCompletedRoundNum + 1);
  if (nextRound && nextRound.status === 'PENDING') {
    const endsAt = new Date(now.getTime() + session.roundDurationSec * 1000);
    await tx.gameRound.update({
      where: { id: nextRound.id },
      data: { status: 'ACTIVE', startedAt: now, endsAt },
    });
    await tx.gameSession.update({
      where: { id: sessionId },
      data: { currentRoundNumber: nextRound.roundNumber },
    });
    return { completed: false, nextRoundNumber: nextRound.roundNumber };
  }

  // Complete session idempotently
  const lockSession = await tx.gameSession.updateMany({
    where: { id: sessionId, status: 'ACTIVE' },
    data: { status: 'COMPLETED', completedAt: now },
  });
  if (lockSession.count === 0) return { completed: true };

  const subs = session.rounds.flatMap((r) => r.submissions);
  const validSubs = subs.filter((s) => s.isValid);
  const totalScore = subs.reduce((sum, s) => sum + (s.pointsEarned || 0), 0);
  const finalDepth = Math.round(totalScore / SCORING.FRONTEND_COMPAT_SCALE);
  const raritySum = validSubs.reduce((sum, s) => sum + (s.rarityScore || 0), 0);
  const avgRarity = validSubs.length > 0 ? Math.round((raritySum / validSubs.length) * 10) / 10 : 0;
  const highestRarity = validSubs.reduce((max, s) => Math.max(max, s.rarityScore || 0), 0);

  await tx.gameSession.update({
    where: { id: sessionId },
    data: { finalDepth },
  });

  const rewardResult = await applyGameRewardsTx(tx, {
    userId,
    mode: 'DAILY',
    totalScore,
    correctCount: validSubs.length,
    totalAnswers: subs.length,
    raritySum,
    highestRarity,
    isWinner: false,
    dateKey: session.dailyChallenge?.dateKey || getUtcDateKey(now),
  });

  await tx.dailyParticipation.update({
    where: { id: session.dailyParticipation.id },
    data: {
      status: 'COMPLETED',
      totalScore,
      averageRarity: avgRarity,
      correctCount: validSubs.length,
      xpEarned: rewardResult.xpEarned + rewardResult.achievementBonusXp,
      completedAt: now,
    },
  });

  await tx.score.upsert({
    where: { sessionId_userId: { sessionId, userId } },
    update: {
      totalPoints: totalScore,
      correctCount: validSubs.length,
      averageRarity: avgRarity,
      xpEarned: rewardResult.xpEarned + rewardResult.achievementBonusXp,
    },
    create: {
      sessionId,
      userId,
      totalPoints: totalScore,
      correctCount: validSubs.length,
      averageRarity: avgRarity,
      rank: 1,
      isWinner: false,
      xpEarned: rewardResult.xpEarned + rewardResult.achievementBonusXp,
    },
  });

  await tx.gameHistory.upsert({
    where: { userId_sessionId: { userId, sessionId } },
    update: {},
    create: {
      userId,
      sessionId,
      mode: 'DAILY',
      score: totalScore,
      averageRarity: avgRarity,
      correctCount: validSubs.length,
      totalRounds: session.totalRounds,
      rank: 1,
      isWinner: false,
      xpEarned: rewardResult.xpEarned + rewardResult.achievementBonusXp,
      playedAt: now,
    },
  });

  return { completed: true, newlyUnlocked: rewardResult.newlyUnlocked };
};

const startDailyDive = async (userId) => {
  const dateKey = getUtcDateKey();
  const challenge = await getOrCreateTodayChallenge(dateKey);

  const existing = await prisma.dailyParticipation.findUnique({
    where: { challengeId_userId: { challengeId: challenge.id, userId } },
  });

  if (existing) {
    if (existing.status === 'COMPLETED') {
      throw new ConflictError(
        'You have already completed today’s Daily Dive. Return tomorrow for a new orbit.',
        'DAILY_ALREADY_COMPLETED',
        { sessionId: existing.sessionId }
      );
    }
    await advanceExpiredRoundIfNeeded(existing.sessionId, userId);
    return serializeActiveSession(existing.sessionId, userId);
  }

  const now = new Date();
  const createdSession = await prisma.$transaction(async (tx) => {
    const session = await tx.gameSession.create({
      data: {
        mode: 'DAILY',
        dailyChallengeId: challenge.id,
        status: 'ACTIVE',
        currentRoundNumber: 1,
        totalRounds: challenge.questionIds.length,
        roundDurationSec: SCORING.DEFAULT_DAILY_DURATION_SEC,
        startedAt: now,
      },
    });

    for (let i = 0; i < challenge.questionIds.length; i += 1) {
      await tx.gameRound.create({
        data: {
          sessionId: session.id,
          roundNumber: i + 1,
          questionId: challenge.questionIds[i],
          status: i === 0 ? 'ACTIVE' : 'PENDING',
          startedAt: i === 0 ? now : null,
          endsAt: i === 0 ? new Date(now.getTime() + SCORING.DEFAULT_DAILY_DURATION_SEC * 1000) : null,
        },
      });
    }

    await tx.dailyParticipation.create({
      data: {
        challengeId: challenge.id,
        userId,
        sessionId: session.id,
        status: 'IN_PROGRESS',
        startedAt: now,
      },
    });

    return session;
  });

  return serializeActiveSession(createdSession.id, userId);
};

const getActiveDailySession = async (userId) => {
  const dateKey = getUtcDateKey();
  const challenge = await getOrCreateTodayChallenge(dateKey);

  const participation = await prisma.dailyParticipation.findUnique({
    where: { challengeId_userId: { challengeId: challenge.id, userId } },
  });

  if (!participation) {
    return { status: 'NOT_STARTED', dateKey, session: null };
  }

  if (participation.status === 'IN_PROGRESS') {
    await advanceExpiredRoundIfNeeded(participation.sessionId, userId);
  }

  const fresh = await prisma.dailyParticipation.findUnique({ where: { id: participation.id } });
  const session = await serializeActiveSession(fresh.sessionId, userId);
  return { status: fresh.status, dateKey, session };
};

const submitDailyAnswer = async (userId, { sessionId, roundId, answer = '', skip = false }) => {
  const now = new Date();
  let unrecognizedPayload = null;

  const outcome = await prisma.$transaction(async (tx) => {
    const session = await tx.gameSession.findUnique({
      where: { id: sessionId },
      include: {
        dailyParticipation: true,
        dailyChallenge: true,
      },
    });

    if (!session || session.mode !== 'DAILY') {
      throw new NotFoundError('Daily Dive session not found.');
    }
    if (!session.dailyParticipation || session.dailyParticipation.userId !== userId) {
      throw new ForbiddenError('You do not own this Daily Dive session.');
    }
    if (session.status !== 'ACTIVE') {
      throw new ConflictError('This Daily Dive session is already completed.', 'SESSION_COMPLETED');
    }

    const round = await tx.gameRound.findUnique({
      where: { id: roundId },
      select: {
        id: true,
        sessionId: true,
        questionId: true,
        roundNumber: true,
        status: true,
        endsAt: true,
      },
    });

    if (!round || round.sessionId !== sessionId) {
      throw new NotFoundError('Round not found in this session.');
    }
    if (round.status !== 'ACTIVE') {
      throw new ConflictError('This round is no longer accepting submissions.', 'ROUND_CLOSED');
    }

    // Prevent duplicate submission
    const duplicate = await tx.submission.findUnique({
      where: { roundId_userId: { roundId, userId } },
    });
    if (duplicate) {
      throw new ConflictError('You have already submitted an answer for this round.', 'DUPLICATE_SUBMISSION');
    }

    const isExpired = round.endsAt && now.getTime() > new Date(round.endsAt).getTime() + 1500;
    const isEffectivelySkipped = skip || isExpired || !String(answer || '').trim();

    let match = {
      isValid: false,
      validationStatus: 'SKIPPED',
      matchType: 'SKIPPED',
      wasCorrected: false,
      confidence: 0,
      originalAnswer: '',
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

    // Calculate deterministic intrinsic rarity (submission counts never affect score)
    const scoreData = scoreDailyIntrinsic({ match, isSkipped: isEffectivelySkipped });

    const createdSub = await tx.submission.create({
      data: {
        roundId: round.id,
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
        rarityScore: scoreData.rarityScore,
        rarityTier: scoreData.rarityTier,
        intrinsicPoints: scoreData.intrinsicPoints,
        pointsEarned: scoreData.pointsEarned,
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

    // Mark round completed idempotently
    await tx.gameRound.updateMany({
      where: { id: round.id, status: 'ACTIVE' },
      data: { status: 'COMPLETED', completedAt: now },
    });

    const advanceResult = await activateNextOrCompleteDailyTx(
      tx,
      sessionId,
      userId,
      round.roundNumber,
      now
    );

    const explanation = isEffectivelySkipped
      ? 'No answer submitted before the countdown closed.'
      : !match.isValid
        ? match.rejectionReason || 'Not an accepted answer for this prompt.'
        : match.matchedAnswer?.rarityExplanation ||
          `Curated ${scoreData.tierLabel} answer (intrinsic rarity ${scoreData.rarityScore}/100).`;

    return {
      roundResult: {
        roundId: round.id,
        roundNumber: round.roundNumber,
        rawAnswer: createdSub.rawAnswer,
        originalAnswer: createdSub.rawAnswer,
        canonicalAnswer: match.canonicalAnswer || null,
        matchedDisplayText: match.canonicalAnswer || match.matchedAnswer?.displayText || null,
        wasCorrected: Boolean(match.wasCorrected),
        correctionConfidence: match.confidence || 0,
        validationStatus: isEffectivelySkipped ? 'SKIPPED' : match.validationStatus,
        matchType: match.matchType,
        rejectionReason: match.rejectionReason || null,
        retryAllowed: Boolean(match.retryAllowed && !match.isValid),
        errorCode: match.errorCode || null,
        isValid: match.isValid,
        isSkipped: isEffectivelySkipped,
        expired: Boolean(isExpired),
        rarityScore: scoreData.rarityScore,
        rarityTier: scoreData.rarityTier,
        intrinsicPoints: scoreData.intrinsicPoints,
        pointsEarned: scoreData.pointsEarned,
        rarityVersion: RARITY_VERSION,
        explanation,
        // Legacy analytics fields preserved for frontend compatibility
        frequency: 0,
        totalValidInPool: 0,
        distinctValidInPool: 0,
        tier: scoreData.tier,
      },
      completed: advanceResult.completed,
      newlyUnlocked: advanceResult.newlyUnlocked || [],
    };
  });

  if (unrecognizedPayload) {
    recordUnrecognizedAnswer(unrecognizedPayload).catch(() => {});
  }

  const session = await serializeActiveSession(sessionId, userId);

  return {
    roundResult: outcome.roundResult,
    completed: outcome.completed,
    newlyUnlocked: outcome.newlyUnlocked,
    session,
  };
};

const getDailyResults = async (sessionId, userId) => {
  const session = await prisma.gameSession.findUnique({
    where: { id: sessionId },
    include: {
      dailyChallenge: true,
      dailyParticipation: true,
      rounds: {
        orderBy: { roundNumber: 'asc' },
        include: {
          question: {
            select: { id: true, prompt: true, category: true, difficulty: true },
          },
          submissions: {
            where: { userId },
            include: {
              acceptedAnswer: { select: { displayText: true } },
              canonicalAnswer: { select: { canonicalName: true } },
            },
          },
        },
      },
    },
  });

  if (!session || session.mode !== 'DAILY') {
    throw new NotFoundError('Daily Dive results not found.');
  }
  if (!session.dailyParticipation || session.dailyParticipation.userId !== userId) {
    throw new ForbiddenError('You cannot view another explorer’s Daily Dive session.');
  }
  if (session.status !== 'COMPLETED') {
    throw new BadRequestError('Daily Dive is not completed yet.', 'SESSION_IN_PROGRESS');
  }

  // Gather intrinsic explanations + analytics for each round (analytics never alter rarity!)
  const roundResults = await Promise.all(
    session.rounds.map(async (r) => {
      const sub = r.submissions[0] || null;
      const rarityScore = sub?.rarityScore ?? 0;
      const tierInfo = getRarityTier(rarityScore);
      const canonicalDisplay =
        sub?.canonicalAnswer?.canonicalName || sub?.acceptedAnswer?.displayText || null;

      let qaExplanation = null;
      if (sub?.canonicalAnswerId) {
        const qa = await prisma.questionAnswer.findUnique({
          where: {
            questionId_canonicalAnswerId: {
              questionId: r.questionId,
              canonicalAnswerId: sub.canonicalAnswerId,
            },
          },
          select: { rarityExplanation: true },
        });
        qaExplanation = qa?.rarityExplanation || null;
      }

      return {
        roundNumber: r.roundNumber,
        prompt: r.question.prompt,
        category: r.question.category,
        difficulty: r.question.difficulty,
        rawAnswer: sub?.rawAnswer || '',
        originalAnswer: sub?.rawAnswer || '',
        canonicalAnswer: canonicalDisplay,
        matchedDisplayText: canonicalDisplay,
        wasCorrected: Boolean(sub?.wasCorrected),
        validationStatus: sub?.validationStatus || (sub?.isSkipped ? 'SKIPPED' : sub?.isValid ? 'EXACT' : 'INVALID'),
        isValid: sub?.isValid || false,
        isSkipped: sub?.isSkipped ?? true,
        rarityScore,
        rarityTier: sub?.rarityTier || tierInfo.tier,
        intrinsicPoints: sub?.intrinsicPoints ?? (sub?.isValid ? tierInfo.points : 0),
        pointsEarned: sub?.pointsEarned || 0,
        rarityVersion: sub?.rarityVersion || RARITY_VERSION,
        tier: tierInfo,
        explanation: !sub || sub.isSkipped
          ? 'No answer submitted before the countdown closed.'
          : !sub.isValid
            ? sub.rejectionReason || 'Not in the curated accepted answer bank for this question.'
            : qaExplanation ||
              `"${canonicalDisplay || sub.rawAnswer}" carries an intrinsic rarity of ${rarityScore}/100 (${tierInfo.label}).`,
      };
    })
  );

  // Compute daily rank, personal best, and global rank
  const profile = await prisma.profile.findUnique({ where: { userId } });
  const [dailyAhead, dailyTotal, globalAhead] = await Promise.all([
    prisma.dailyParticipation.count({
      where: {
        challengeId: session.dailyChallengeId,
        status: 'COMPLETED',
        totalScore: { gt: session.dailyParticipation.totalScore },
      },
    }),
    prisma.dailyParticipation.count({
      where: { challengeId: session.dailyChallengeId, status: 'COMPLETED' },
    }),
    prisma.profile.count({
      where: { user: { role: 'USER' }, xp: { gt: profile?.xp || 0 } },
    }),
  ]);

  const unlocked = await prisma.userAchievement.findMany({
    where: {
      userId,
      unlockedAt: { gte: new Date(session.startedAt.getTime() - 5000) },
    },
    include: { achievement: true },
  });

  return {
    sessionId: session.id,
    dateKey: session.dailyChallenge?.dateKey,
    totalScore: session.dailyParticipation.totalScore,
    correctCount: session.dailyParticipation.correctCount,
    totalRounds: session.totalRounds,
    averageRarity: session.dailyParticipation.averageRarity,
    xpEarned: session.dailyParticipation.xpEarned,
    completedAt: session.dailyParticipation.completedAt,
    dailyRank: dailyAhead + 1,
    dailyTotalPlayers: dailyTotal,
    personalBest: profile?.highestScore || session.dailyParticipation.totalScore,
    globalRank: globalAhead + 1,
    currentStreak: profile?.currentStreak || 1,
    rounds: roundResults,
    newlyUnlockedAchievements: unlocked.map((u) => u.achievement),
  };
};

module.exports = {
  getOrCreateTodayChallenge,
  getTodayOverview,
  startDailyDive,
  getActiveDailySession,
  submitDailyAnswer,
  getDailyResults,
};
