const prisma = require('../config/prisma');
const { buildQuestionDictionary } = require('../algorithms/normalize');

/**
 * Fast in-memory Question-Answer Dictionary Cache.
 * Eliminates repeated full-table reads and enables sub-millisecond answer validation
 * against ONLY the relevant question's curated answer bank.
 *
 * Invalidated automatically when an admin updates/adds/deletes a question or answer.
 */

const cache = new Map(); // questionId -> { dict, meta, loadedAt }
const TTL_MS = 10 * 60 * 1000; // 10 minutes

const loadQuestionDictionary = async (questionId, { forceRefresh = false } = {}) => {
  if (!questionId) return null;

  const existing = cache.get(questionId);
  if (!forceRefresh && existing && Date.now() - existing.loadedAt < TTL_MS) {
    return existing;
  }

  const question = await prisma.question.findUnique({
    where: { id: questionId },
    include: {
      questionAnswers: {
        where: { isVerified: true },
        include: {
          canonicalAnswer: {
            include: {
              aliases: {
                where: { isVerified: true },
                select: { alias: true, normalizedAlias: true, aliasType: true, confidence: true },
              },
            },
          },
        },
      },
      // Legacy fallback in case an admin created a question before syncing QuestionAnswer
      acceptedAnswers: true,
    },
  });

  if (!question) return null;

  let entries = [];
  if (question.questionAnswers && question.questionAnswers.length > 0) {
    entries = question.questionAnswers.map((qa) => ({
      canonicalAnswerId: qa.canonicalAnswerId,
      canonicalName: qa.canonicalAnswer.canonicalName,
      normalizedName: qa.canonicalAnswer.normalizedName,
      displayText: qa.canonicalAnswer.canonicalName,
      normalizedText: qa.canonicalAnswer.normalizedName,
      description: qa.canonicalAnswer.description,
      factualMetadata: qa.canonicalAnswer.factualMetadata,
      aliases: qa.canonicalAnswer.aliases.map((a) => a.alias),
      intrinsicRarityScore: qa.intrinsicRarityScore,
      rarityTier: qa.rarityTier,
      pointValue: qa.pointValue,
      rarityExplanation: qa.rarityExplanation,
      sourceReference: qa.sourceReference,
    }));
  } else if (question.acceptedAnswers && question.acceptedAnswers.length > 0) {
    entries = question.acceptedAnswers.map((aa) => ({
      acceptedAnswerId: aa.id,
      displayText: aa.displayText,
      normalizedText: aa.normalizedText,
      aliases: aa.aliases || [],
      intrinsicRarityScore: 25,
      rarityTier: 'UNCOMMON',
      pointValue: 25,
      rarityExplanation: null,
    }));
  }

  // Also map acceptedAnswerId if matching legacy rows exist (for FK compatibility)
  if (question.acceptedAnswers && question.acceptedAnswers.length > 0 && question.questionAnswers.length > 0) {
    const legacyByNorm = new Map(question.acceptedAnswers.map((a) => [a.normalizedText, a.id]));
    for (const e of entries) {
      const legacyId = legacyByNorm.get(e.normalizedText);
      if (legacyId) e.acceptedAnswerId = legacyId;
    }
  }

  const dict = buildQuestionDictionary(entries);
  const record = {
    dict,
    meta: {
      id: question.id,
      prompt: question.prompt,
      category: question.category,
      difficulty: question.difficulty,
      rarityVersion: question.rarityVersion,
      answerCount: entries.length,
    },
    loadedAt: Date.now(),
  };

  cache.set(questionId, record);
  return record;
};

const invalidateQuestion = (questionId) => {
  if (questionId) cache.delete(questionId);
};

const clearCache = () => {
  cache.clear();
};

const getCacheStats = () => ({
  cachedQuestions: cache.size,
});

module.exports = {
  loadQuestionDictionary,
  invalidateQuestion,
  clearCache,
  getCacheStats,
};

