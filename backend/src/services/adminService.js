const prisma = require('../config/prisma');
const { normalizeAnswer } = require('../algorithms/normalize');
const { getRarityTier } = require('../algorithms/rarity');
const { RARITY_VERSION } = require('../config/constants');
const { invalidateQuestion } = require('./answerCache');
const { listAdminQuestions, findByIdWithAnswers } = require('../repositories/questionRepository');
const { getStartOfUtcDay } = require('../utils/dates');
const { ConflictError, NotFoundError } = require('../utils/errors');

/**
 * Syncs a canonical answer + aliases + question-specific intrinsic rarity mapping.
 */
const syncIntrinsicAnswerTx = async (tx, {
  questionId,
  displayText,
  aliases = [],
  intrinsicRarityScore = 25,
  rarityExplanation = null,
  sourceReference = 'admin-curated',
}) => {
  const norm = normalizeAnswer(displayText);
  if (!norm) return null;

  const canonical = await tx.canonicalAnswer.upsert({
    where: { normalizedName: norm },
    update: {},
    create: {
      canonicalName: displayText.trim(),
      normalizedName: norm,
      verificationStatus: 'VERIFIED',
    },
  });

  for (const rawAlias of aliases) {
    const nAlias = normalizeAnswer(rawAlias);
    if (!nAlias || nAlias === norm) continue;
    await tx.answerAlias.upsert({
      where: {
        canonicalAnswerId_normalizedAlias: {
          canonicalAnswerId: canonical.id,
          normalizedAlias: nAlias,
        },
      },
      update: { isVerified: true },
      create: {
        canonicalAnswerId: canonical.id,
        alias: rawAlias.trim(),
        normalizedAlias: nAlias,
        aliasType: 'SYNONYM',
        confidence: 1.0,
        isVerified: true,
      },
    });
  }

  const tierInfo = getRarityTier(intrinsicRarityScore);
  return tx.questionAnswer.upsert({
    where: {
      questionId_canonicalAnswerId: {
        questionId,
        canonicalAnswerId: canonical.id,
      },
    },
    update: {
      intrinsicRarityScore: Number(intrinsicRarityScore),
      rarityTier: tierInfo.tier,
      pointValue: tierInfo.points,
      ...(rarityExplanation ? { rarityExplanation } : {}),
      isVerified: true,
      sourceReference,
    },
    create: {
      questionId,
      canonicalAnswerId: canonical.id,
      intrinsicRarityScore: Number(intrinsicRarityScore),
      rarityTier: tierInfo.tier,
      pointValue: tierInfo.points,
      rarityExplanation: rarityExplanation || `Admin-curated ${tierInfo.label} answer.`,
      isVerified: true,
      sourceReference,
    },
  });
};

const getQuestions = async ({ search, category, isActive, page = 1, limit = 20 }) => {
  const parsedActive =
    isActive === 'true' ? true : isActive === 'false' ? false : undefined;
  const [items, total] = await listAdminQuestions({
    search,
    category,
    isActive: parsedActive,
    page: Number(page) || 1,
    limit: Math.min(50, Number(limit) || 20),
  });

  return {
    items,
    pagination: {
      page: Number(page) || 1,
      limit: Math.min(50, Number(limit) || 20),
      total,
      totalPages: Math.max(1, Math.ceil(total / (Math.min(50, Number(limit) || 20)))),
    },
  };
};

const createQuestion = async ({ prompt, category, difficulty, answerType, isActive, acceptedAnswers }) => {
  const deduped = new Map();
  for (const ans of acceptedAnswers) {
    const norm = normalizeAnswer(ans.displayText);
    if (!norm) continue;
    const aliases = Array.from(
      new Set((ans.aliases || []).map((a) => normalizeAnswer(a)).filter((a) => a && a !== norm))
    );
    deduped.set(norm, {
      normalizedText: norm,
      displayText: ans.displayText.trim(),
      aliases,
      baselineWeight: ans.baselineWeight || 1.0,
    });
  }

  const created = await prisma.$transaction(async (tx) => {
    const question = await tx.question.create({
      data: {
        prompt: prompt.trim(),
        category,
        difficulty: difficulty || 'MEDIUM',
        answerType: answerType || 'OPEN_ENDED',
        isActive: isActive !== false,
        rarityVersion: RARITY_VERSION,
        acceptedAnswers: {
          create: [...deduped.values()],
        },
      },
      include: { acceptedAnswers: true },
    });

    for (const ans of acceptedAnswers) {
      await syncIntrinsicAnswerTx(tx, {
        questionId: question.id,
        displayText: ans.displayText,
        aliases: ans.aliases || [],
        intrinsicRarityScore:
          typeof ans.intrinsicRarityScore === 'number' ? ans.intrinsicRarityScore : 25,
        rarityExplanation: ans.rarityExplanation || null,
      });
    }

    return question;
  });

  invalidateQuestion(created.id);
  return created;
};

const updateQuestion = async (id, data) => {
  const existing = await findByIdWithAnswers(id);
  if (!existing) throw new NotFoundError('Question not found.');

  return prisma.$transaction(async (tx) => {
    await tx.question.update({
      where: { id },
      data: {
        ...(data.prompt ? { prompt: data.prompt.trim() } : {}),
        ...(data.category ? { category: data.category } : {}),
        ...(data.difficulty ? { difficulty: data.difficulty } : {}),
        ...(typeof data.isActive === 'boolean' ? { isActive: data.isActive } : {}),
      },
    });

    if (Array.isArray(data.acceptedAnswers)) {
      for (const ans of data.acceptedAnswers) {
        const norm = normalizeAnswer(ans.displayText);
        if (!norm) continue;
        const aliases = Array.from(
          new Set((ans.aliases || []).map((a) => normalizeAnswer(a)).filter((a) => a && a !== norm))
        );
        await tx.acceptedAnswer.upsert({
          where: { questionId_normalizedText: { questionId: id, normalizedText: norm } },
          update: { displayText: ans.displayText.trim(), aliases },
          create: {
            questionId: id,
            normalizedText: norm,
            displayText: ans.displayText.trim(),
            aliases,
            baselineWeight: ans.baselineWeight || 1.0,
          },
        });
        await syncIntrinsicAnswerTx(tx, {
          questionId: id,
          displayText: ans.displayText,
          aliases: ans.aliases || [],
          intrinsicRarityScore:
            typeof ans.intrinsicRarityScore === 'number' ? ans.intrinsicRarityScore : 25,
          rarityExplanation: ans.rarityExplanation || null,
        });
      }
    }

    invalidateQuestion(id);
    return tx.question.findUnique({
      where: { id },
      include: { acceptedAnswers: { orderBy: { displayText: 'asc' } } },
    });
  });
};

const addAcceptedAnswer = async (
  questionId,
  { displayText, aliases = [], intrinsicRarityScore = 25, rarityExplanation = null }
) => {
  const question = await prisma.question.findUnique({ where: { id: questionId } });
  if (!question) throw new NotFoundError('Question not found.');

  const norm = normalizeAnswer(displayText);
  if (!norm) throw new ConflictError('Invalid answer text.');

  const normalizedAliases = Array.from(
    new Set(aliases.map((a) => normalizeAnswer(a)).filter((a) => a && a !== norm))
  );

  const saved = await prisma.$transaction(async (tx) => {
    const legacy = await tx.acceptedAnswer.upsert({
      where: { questionId_normalizedText: { questionId, normalizedText: norm } },
      update: { displayText: displayText.trim(), aliases: normalizedAliases },
      create: {
        questionId,
        normalizedText: norm,
        displayText: displayText.trim(),
        aliases: normalizedAliases,
      },
    });
    await syncIntrinsicAnswerTx(tx, {
      questionId,
      displayText,
      aliases,
      intrinsicRarityScore,
      rarityExplanation,
    });
    return legacy;
  });

  invalidateQuestion(questionId);
  return saved;
};

const deleteQuestion = async (id) => {
  const existing = await prisma.question.findUnique({
    where: { id },
    include: { _count: { select: { gameRounds: true } } },
  });
  if (!existing) throw new NotFoundError('Question not found.');

  invalidateQuestion(id);
  // Soft-deactivate if already used in historical game rounds to preserve referential integrity
  if (existing._count.gameRounds > 0) {
    return prisma.question.update({
      where: { id },
      data: { isActive: false },
    });
  }

  return prisma.question.delete({ where: { id } });
};

const reviewUnrecognizedAnswer = async (
  id,
  { action, displayText, aliases = [], intrinsicRarityScore = 40, rarityExplanation = null }
) => {
  const entry = await prisma.unrecognizedAnswer.findUnique({ where: { id } });
  if (!entry) throw new NotFoundError('Unrecognized answer entry not found.');

  const result = await prisma.$transaction(async (tx) => {
    if (action === 'APPROVE') {
      const text = (displayText || entry.rawText).trim();
      const norm = normalizeAnswer(text);
      const normAliases = Array.from(
        new Set(aliases.map((a) => normalizeAnswer(a)).filter((a) => a && a !== norm))
      );
      await tx.acceptedAnswer.upsert({
        where: { questionId_normalizedText: { questionId: entry.questionId, normalizedText: norm } },
        update: { displayText: text, aliases: normAliases },
        create: {
          questionId: entry.questionId,
          normalizedText: norm,
          displayText: text,
          aliases: normAliases,
        },
      });
      await syncIntrinsicAnswerTx(tx, {
        questionId: entry.questionId,
        displayText: text,
        aliases,
        intrinsicRarityScore,
        rarityExplanation,
        sourceReference: 'admin-review-approved',
      });
    }

    return tx.unrecognizedAnswer.update({
      where: { id },
      data: {
        status: action === 'APPROVE' ? 'APPROVED' : 'REJECTED',
        reviewedAt: new Date(),
      },
    });
  });

  if (action === 'APPROVE') invalidateQuestion(entry.questionId);
  return result;
};

const getAnalytics = async () => {
  const todayStart = getStartOfUtcDay();

  const [
    totalUsers,
    totalGames,
    activeRooms,
    dailyParticipantsToday,
    totalQuestions,
    activeQuestions,
    categoryCounts,
    topQuestions,
    unrecognizedAnswers,
    recentHistory,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.gameSession.count({ where: { status: 'COMPLETED' } }),
    prisma.gameRoom.count({ where: { status: { in: ['WAITING', 'IN_PROGRESS'] } } }),
    prisma.dailyParticipation.count({ where: { startedAt: { gte: todayStart } } }),
    prisma.question.count(),
    prisma.question.count({ where: { isActive: true } }),
    prisma.question.groupBy({
      by: ['category'],
      _count: { id: true },
      orderBy: { _count: { id: 'desc' } },
    }),
    prisma.question.findMany({
      take: 8,
      include: {
        _count: { select: { submissions: true, acceptedAnswers: true } },
        submissions: {
          where: { isValid: true },
          select: { rarityScore: true, normalizedAnswer: true },
        },
      },
      orderBy: { submissions: { _count: 'desc' } },
    }),
    prisma.unrecognizedAnswer.findMany({
      where: { status: 'PENDING' },
      orderBy: { hitCount: 'desc' },
      take: 25,
      include: {
        question: { select: { id: true, prompt: true, category: true } },
      },
    }),
    prisma.gameHistory.findMany({
      orderBy: { playedAt: 'desc' },
      take: 14,
      select: { mode: true, score: true, averageRarity: true, playedAt: true },
    }),
  ]);

  const popularQuestions = topQuestions.map((q) => {
    const validCount = q.submissions.length;
    const avgRarity =
      validCount > 0
        ? Math.round(
            (q.submissions.reduce((acc, s) => acc + (s.rarityScore || 0), 0) / validCount) * 10
          ) / 10
        : 0;
    const freqMap = new Map();
    for (const s of q.submissions) {
      freqMap.set(s.normalizedAnswer, (freqMap.get(s.normalizedAnswer) || 0) + 1);
    }
    const topAnswers = [...freqMap.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([answer, count]) => ({ answer, count }));

    return {
      id: q.id,
      prompt: q.prompt,
      category: q.category,
      difficulty: q.difficulty,
      totalSubmissions: q._count.submissions,
      acceptedAnswersCount: q._count.acceptedAnswers,
      validCount,
      averageRarity: avgRarity,
      topAnswers,
    };
  });

  return {
    overview: {
      totalUsers,
      totalGames,
      activeRooms,
      dailyParticipantsToday,
      totalQuestions,
      activeQuestions,
      pendingUnrecognized: unrecognizedAnswers.length,
    },
    categories: categoryCounts.map((c) => ({ category: c.category, count: c._count.id })),
    popularQuestions,
    unrecognizedAnswers,
    recentActivity: recentHistory,
  };
};

module.exports = {
  getQuestions,
  createQuestion,
  updateQuestion,
  addAcceptedAnswer,
  deleteQuestion,
  reviewUnrecognizedAnswer,
  getAnalytics,
};

