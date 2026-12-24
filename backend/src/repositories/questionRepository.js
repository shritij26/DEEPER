const prisma = require('../config/prisma');
const { normalizeAnswer } = require('../algorithms/normalize');

const findActiveQuestionsWithAnswers = () =>
  prisma.question.findMany({
    where: { isActive: true },
    include: { acceptedAnswers: true },
    orderBy: { id: 'asc' },
  });

const findByIdWithAnswers = (id) =>
  prisma.question.findUnique({
    where: { id },
    include: { acceptedAnswers: { orderBy: { displayText: 'asc' } } },
  });

const listAdminQuestions = ({ search, category, isActive, page = 1, limit = 20 }) => {
  const where = {};
  if (category) where.category = category;
  if (typeof isActive === 'boolean') where.isActive = isActive;
  if (search) {
    where.prompt = { contains: search, mode: 'insensitive' };
  }

  return Promise.all([
    prisma.question.findMany({
      where,
      include: {
        acceptedAnswers: { orderBy: { displayText: 'asc' } },
        _count: { select: { submissions: true, unrecognizedAnswers: true } },
      },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.question.count({ where }),
  ]);
};

const recordUnrecognizedAnswer = async ({ questionId, rawText, normalizedText }) => {
  const norm = normalizedText || normalizeAnswer(rawText);
  if (!norm || !questionId) return null;

  return prisma.unrecognizedAnswer.upsert({
    where: {
      questionId_normalizedText: {
        questionId,
        normalizedText: norm,
      },
    },
    update: {
      hitCount: { increment: 1 },
      rawText: rawText.slice(0, 120),
    },
    create: {
      questionId,
      rawText: rawText.slice(0, 120),
      normalizedText: norm,
      hitCount: 1,
      status: 'PENDING',
    },
  });
};

module.exports = {
  findActiveQuestionsWithAnswers,
  findByIdWithAnswers,
  listAdminQuestions,
  recordUnrecognizedAnswer,
};

