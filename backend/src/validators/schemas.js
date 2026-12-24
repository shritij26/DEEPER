const { z } = require('zod');
const { QUESTION_CATEGORIES, AVATAR_OPTIONS } = require('../config/constants');

const avatarIds = AVATAR_OPTIONS.map((a) => a.id);

const registerSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .max(24, 'Username must be at most 24 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores'),
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100, 'Password is too long'),
  displayName: z.string().trim().min(1).max(32).optional(),
});

const loginSchema = z.object({
  email: z.string().trim().email('Please provide a valid email address').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

const updateProfileSchema = z
  .object({
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(24, 'Username must be at most 24 characters')
      .regex(/^[a-zA-Z0-9_]+$/, 'Username may only contain letters, numbers, and underscores')
      .optional(),
    displayName: z.string().trim().min(1, 'Display name cannot be empty').max(32).optional(),
    avatarId: z.enum(avatarIds).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: 'Provide at least one profile field to update',
  });

const dailySubmitSchema = z.object({
  sessionId: z.string().min(1, 'sessionId is required'),
  roundId: z.string().min(1, 'roundId is required'),
  answer: z.string().max(120, 'Answer must be 120 characters or fewer').optional().default(''),
  skip: z.boolean().optional().default(false),
});

const createRoomSchema = z.object({
  name: z.string().trim().min(2, 'Room name must be at least 2 characters').max(40, 'Room name is too long'),
  maxPlayers: z.coerce.number().int().min(2).max(5).default(4),
  roundCount: z.coerce
    .number()
    .int()
    .refine((v) => v === 5 || v === 7, 'Rounds must be 5 or 7')
    .default(5),
  roundDurationSec: z.coerce
    .number()
    .int()
    .refine((v) => v === 20 || v === 25, 'Round duration must be 20 or 25 seconds')
    .default(25),
  password: z.string().max(40).optional().default(''),
  displayName: z.string().trim().min(1).max(32).optional(),
});

const joinRoomSchema = z.object({
  roomCode: z
    .string()
    .trim()
    .toUpperCase()
    .length(6, 'Room code must be 6 characters'),
  password: z.string().max(40).optional().default(''),
  displayName: z.string().trim().min(1).max(32).optional(),
});

const createQuestionSchema = z.object({
  prompt: z.string().trim().min(6, 'Question prompt must be at least 6 characters').max(220),
  category: z.enum(QUESTION_CATEGORIES),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
  answerType: z.string().trim().min(1).max(40).default('OPEN_ENDED'),
  isActive: z.boolean().optional().default(true),
  acceptedAnswers: z
    .array(
      z.object({
        displayText: z.string().trim().min(1).max(80),
        aliases: z.array(z.string().trim().min(1).max(80)).optional().default([]),
        baselineWeight: z.coerce.number().positive().max(10).optional().default(1.0),
        intrinsicRarityScore: z.coerce.number().min(0).max(100).optional(),
        rarityExplanation: z.string().trim().max(300).optional(),
      })
    )
    .min(1, 'At least one accepted answer is required'),
});

const updateQuestionSchema = z.object({
  prompt: z.string().trim().min(6).max(220).optional(),
  category: z.enum(QUESTION_CATEGORIES).optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
  isActive: z.boolean().optional(),
  acceptedAnswers: z
    .array(
      z.object({
        displayText: z.string().trim().min(1).max(80),
        aliases: z.array(z.string().trim().min(1).max(80)).optional().default([]),
        baselineWeight: z.coerce.number().positive().max(10).optional().default(1.0),
      })
    )
    .optional(),
});

const addAcceptedAnswerSchema = z.object({
  displayText: z.string().trim().min(1).max(80),
  aliases: z.array(z.string().trim().min(1).max(80)).optional().default([]),
  intrinsicRarityScore: z.coerce.number().min(0).max(100).optional(),
  rarityExplanation: z.string().trim().max(300).optional(),
});

const reviewUnrecognizedSchema = z.object({
  action: z.enum(['APPROVE', 'REJECT']),
  displayText: z.string().trim().min(1).max(80).optional(),
  aliases: z.array(z.string().trim().min(1).max(80)).optional().default([]),
  intrinsicRarityScore: z.coerce.number().min(0).max(100).optional(),
  rarityExplanation: z.string().trim().max(300).optional(),
});

const leaderboardQuerySchema = z.object({
  period: z.enum(['daily', 'weekly', 'all-time']).default('all-time'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(15),
});

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  dailySubmitSchema,
  createRoomSchema,
  joinRoomSchema,
  createQuestionSchema,
  updateQuestionSchema,
  addAcceptedAnswerSchema,
  reviewUnrecognizedSchema,
  leaderboardQuerySchema,
};

