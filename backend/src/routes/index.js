const express = require('express');
const prisma = require('../config/prisma');
const {
  SCORING,
  RARITY_VERSION,
  RARITY_TIERS,
  COSMIC_REGIONS,
  QUESTION_CATEGORIES,
  AVATAR_OPTIONS,
} = require('../config/constants');
const { authenticate, optionalAuth, requireAdmin } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimit');
const schemas = require('../validators/schemas');

const authController = require('../controllers/authController');
const dailyController = require('../controllers/dailyController');
const roomController = require('../controllers/roomController');
const socialController = require('../controllers/socialController');
const adminController = require('../controllers/adminController');

const router = express.Router();

// Health check
router.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    res.json({
      success: true,
      data: {
        status: 'ok',
        service: 'deeper-api',
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
    });
  } catch (err) {
    res.status(503).json({
      success: false,
      error: {
        code: 'DB_UNAVAILABLE',
        message: 'Database connection check failed',
      },
    });
  }
});

// Public metadata config (non-sensitive constants)
router.get('/meta', (_req, res) => {
  res.json({
    success: true,
    data: {
      scoring: SCORING,
      rarityVersion: RARITY_VERSION,
      rarityTiers: RARITY_TIERS,
      regions: COSMIC_REGIONS,
      categories: QUESTION_CATEGORIES,
      avatars: AVATAR_OPTIONS,
    },
  });
});

// Hierarchical category taxonomy (read-only public reference)
router.get('/categories', async (_req, res, next) => {
  try {
    const categories = await prisma.category.findMany({
      where: { parentCategoryId: null },
      orderBy: { name: 'asc' },
      include: {
        children: {
          orderBy: { name: 'asc' },
          select: { id: true, name: true, slug: true, description: true },
        },
        _count: { select: { questions: true } },
      },
    });
    res.json({ success: true, data: { categories } });
  } catch (err) {
    next(err);
  }
});

// Auth routes
router.post('/auth/register', authLimiter, validate(schemas.registerSchema), authController.register);
router.post('/auth/login', authLimiter, validate(schemas.loginSchema), authController.login);
router.post('/auth/logout', authController.logout);
router.get('/auth/me', authenticate, authController.me);

// Dashboard
router.get('/dashboard', authenticate, socialController.getDashboard);

// Daily Dive
router.get('/daily/today', authenticate, dailyController.getToday);
router.post('/daily/start', authenticate, dailyController.start);
router.get('/daily/session', authenticate, dailyController.getSession);
router.post('/daily/submit', authenticate, validate(schemas.dailySubmitSchema), dailyController.submit);
router.get('/daily/results/:sessionId', authenticate, dailyController.getResults);

// Multiplayer Rooms
router.get('/rooms/public', authenticate, roomController.listPublic);
router.post('/rooms', authenticate, validate(schemas.createRoomSchema), roomController.create);
router.post('/rooms/join', authenticate, validate(schemas.joinRoomSchema), roomController.join);
router.get('/rooms/:roomCode', authenticate, roomController.getRoom);
router.post('/rooms/:roomCode/leave', authenticate, roomController.leave);
router.post('/rooms/:roomCode/start', authenticate, roomController.start);
router.post('/rooms/:roomCode/ready', authenticate, roomController.ready);
router.post('/rooms/:roomCode/kick', authenticate, roomController.kick);

// Leaderboard (optionalAuth lets public landing page preview top explorers)
router.get(
  '/leaderboard',
  optionalAuth,
  validate(schemas.leaderboardQuerySchema, 'query'),
  socialController.getLeaderboard
);

// Users & Profile
router.patch('/users/profile', authenticate, validate(schemas.updateProfileSchema), socialController.updateProfile);
router.get('/users/:username', optionalAuth, socialController.getPublicProfile);

// Achievements
router.get('/achievements', optionalAuth, socialController.getAchievements);

// Admin routes
router.get('/admin/questions', authenticate, requireAdmin, adminController.listQuestions);
router.post('/admin/questions', authenticate, requireAdmin, validate(schemas.createQuestionSchema), adminController.createQuestion);
router.patch('/admin/questions/:id', authenticate, requireAdmin, validate(schemas.updateQuestionSchema), adminController.updateQuestion);
router.delete('/admin/questions/:id', authenticate, requireAdmin, adminController.deleteQuestion);
router.post('/admin/questions/:id/answers', authenticate, requireAdmin, validate(schemas.addAcceptedAnswerSchema), adminController.addAcceptedAnswer);
router.post('/admin/unrecognized/:id/review', authenticate, requireAdmin, validate(schemas.reviewUnrecognizedSchema), adminController.reviewUnrecognized);
router.get('/admin/analytics', authenticate, requireAdmin, adminController.getAnalytics);

module.exports = router;

