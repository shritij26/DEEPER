const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');
const QUESTIONS = require('./questionsData');
const { CATEGORY_TAXONOMY, EXTRA_QUESTIONS } = require('./intrinsicQuestionsData');
const { normalizeAnswer } = require('../src/algorithms/normalize');
const { getRarityTier, scoreIntrinsicAnswer, RARITY_VERSION } = require('../src/algorithms/rarity');

const prisma = new PrismaClient();

/**
 * Deterministic intrinsic rarity curve for legacy position-ordered lists.
 * Index 0 is the most immediately recalled (Common), deepening progressively
 * toward Deep Cut / Legendary — NEVER influenced by player submissions.
 */
const deriveLegacyIntrinsicRarity = (index, total) => {
  if (total <= 1) return 25;
  const ratio = index / (total - 1);
  // Smooth curve spanning ~6 (Common) to ~94 (Legendary)
  const score = 6 + Math.pow(ratio, 0.92) * 88;
  return Math.round(Math.max(4, Math.min(96, score)) * 10) / 10;
};

const ACHIEVEMENTS = [
  {
    code: 'FIRST_CONTACT',
    name: 'First Contact',
    description: 'Complete your first expedition in DEEPER.',
    icon: 'Rocket',
    xpReward: 100,
    criteria: { type: 'TOTAL_GAMES', value: 1 },
  },
  {
    code: 'UNCOMMON_MIND',
    name: 'Uncommon Mind',
    description: 'Submit a valid answer with an intrinsic rarity score of 75 or higher.',
    icon: 'Sparkles',
    xpReward: 150,
    criteria: { type: 'HIGHEST_RARITY', value: 75 },
  },
  {
    code: 'VOID_WHISPER',
    name: 'Void Whisper',
    description: 'Uncover a legendary answer with intrinsic rarity 90 or higher.',
    icon: 'Orbit',
    xpReward: 250,
    criteria: { type: 'HIGHEST_RARITY', value: 90 },
  },
  {
    code: 'EXPLORER',
    name: 'Explorer',
    description: 'Complete 10 expeditions across any mode.',
    icon: 'Compass',
    xpReward: 200,
    criteria: { type: 'TOTAL_GAMES', value: 10 },
  },
  {
    code: 'CHALLENGER',
    name: 'Challenger',
    description: 'Claim victory in 5 Multiplayer Arena matches.',
    icon: 'Trophy',
    xpReward: 300,
    criteria: { type: 'TOTAL_WINS', value: 5 },
  },
  {
    code: 'CONSISTENT_EXPLORER',
    name: 'Consistent Explorer',
    description: 'Maintain a 7-day Daily Dive streak.',
    icon: 'Flame',
    xpReward: 250,
    criteria: { type: 'CURRENT_STREAK', value: 7 },
  },
  {
    code: 'BEYOND_THE_KNOWN',
    name: 'Beyond the Known',
    description: 'Maintain an average rarity above 65 across at least 3 games.',
    icon: 'Telescope',
    xpReward: 350,
    criteria: { type: 'AVG_RARITY', value: 65, minGames: 3 },
  },
  {
    code: 'SHARP_SIGNAL',
    name: 'Sharp Signal',
    description: 'Score 1,200+ points in a single expedition.',
    icon: 'Zap',
    xpReward: 200,
    criteria: { type: 'HIGHEST_SCORE', value: 1200 },
  },
];

const DEMO_EXPLORERS = [
  { username: 'nova_drifter', email: 'nova@deeper.game', displayName: 'Nova Drifter', avatarId: 'cyan-pulsar', xp: 4250, level: 9, totalGames: 24, totalWins: 9, currentStreak: 8, longestStreak: 12, totalCorrect: 138, totalAnswers: 158, totalRaritySum: 9798, highestScore: 1680, highestRarity: 91.4 },
  { username: 'quasar_mint', email: 'quasar@deeper.game', displayName: 'Quasar', avatarId: 'orbit-violet', xp: 2890, level: 6, totalGames: 16, totalWins: 6, currentStreak: 5, longestStreak: 9, totalCorrect: 92, totalAnswers: 108, totalRaritySum: 6256, highestScore: 1540, highestRarity: 87.5 },
  { username: 'kepler_echo', email: 'kepler@deeper.game', displayName: 'Kepler Echo', avatarId: 'indigo-void', xp: 1920, level: 4, totalGames: 12, totalWins: 4, currentStreak: 3, longestStreak: 6, totalCorrect: 68, totalAnswers: 82, totalRaritySum: 4352, highestScore: 1410, highestRarity: 83.2 },
  { username: 'vortex_lyn', email: 'vortex@deeper.game', displayName: 'Vortex Lyn', avatarId: 'eclipse-rose', xp: 1180, level: 3, totalGames: 8, totalWins: 2, currentStreak: 2, longestStreak: 4, totalCorrect: 45, totalAnswers: 56, totalRaritySum: 2790, highestScore: 1290, highestRarity: 79.0 },
  { username: 'solaris_zen', email: 'solaris@deeper.game', displayName: 'Solaris', avatarId: 'nova-amber', xp: 640, level: 2, totalGames: 5, totalWins: 1, currentStreak: 1, longestStreak: 3, totalCorrect: 27, totalAnswers: 35, totalRaritySum: 1512, highestScore: 1120, highestRarity: 72.5 },
  { username: 'aphelion_k', email: 'aphelion@deeper.game', displayName: 'Aphelion', avatarId: 'deep-emerald', xp: 390, level: 1, totalGames: 3, totalWins: 0, currentStreak: 1, longestStreak: 1, totalCorrect: 16, totalAnswers: 21, totalRaritySum: 860, highestScore: 980, highestRarity: 64.0 },
];

const hashSeed = (str) => {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

const seededShuffle = (items, seedStr) => {
  const arr = [...items];
  let seed = hashSeed(seedStr);
  const rand = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

const slugify = (str) =>
  String(str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

async function seedCategories() {
  const parentMap = new Map(); // name -> id
  const subMap = new Map(); // `${parent}::${sub}` -> id

  for (const cat of CATEGORY_TAXONOMY) {
    const parentSlug = slugify(cat.name);
    const parent = await prisma.category.upsert({
      where: { slug: parentSlug },
      update: { name: cat.name, description: cat.description },
      create: {
        name: cat.name,
        slug: parentSlug,
        description: cat.description,
        parentCategoryId: null,
      },
    });
    parentMap.set(cat.name, parent.id);

    for (const subName of cat.subcategories || []) {
      const subSlug = `${parentSlug}--${slugify(subName)}`;
      const sub = await prisma.category.upsert({
        where: { slug: subSlug },
        update: { name: subName, parentCategoryId: parent.id },
        create: {
          name: subName,
          slug: subSlug,
          description: `${subName} under ${cat.name}`,
          parentCategoryId: parent.id,
        },
      });
      subMap.set(`${cat.name}::${subName}`, sub.id);
    }
  }

  console.log(`Seeded ${parentMap.size} parent categories and ${subMap.size} subcategories.`);
  return { parentMap, subMap };
}

/**
 * Helper to upsert a canonical answer, its aliases, its QuestionAnswer link,
 * and the legacy AcceptedAnswer row (for backward compatibility).
 */
async function upsertQuestionAnswerEntry({
  canonicalCache,
  questionId,
  displayText,
  aliases = [],
  intrinsicRarityScore,
  explanation = null,
  sourceReference = 'deeper-curated-v2',
  factualMetadata = null,
}) {
  const norm = normalizeAnswer(displayText);
  if (!norm) return null;

  let canonicalId = canonicalCache.get(norm);
  if (!canonicalId) {
    const canonical = await prisma.canonicalAnswer.upsert({
      where: { normalizedName: norm },
      update: {},
      create: {
        canonicalName: displayText.trim(),
        normalizedName: norm,
        factualMetadata: factualMetadata || undefined,
        verificationStatus: 'VERIFIED',
      },
      select: { id: true },
    });
    canonicalId = canonical.id;
    canonicalCache.set(norm, canonicalId);
  }

  // Normalize & upsert aliases
  const normAliases = Array.from(
    new Set(aliases.map((a) => normalizeAnswer(a)).filter((a) => a && a !== norm))
  );
  for (const rawAlias of aliases) {
    const nAlias = normalizeAnswer(rawAlias);
    if (!nAlias || nAlias === norm) continue;
    await prisma.answerAlias.upsert({
      where: {
        canonicalAnswerId_normalizedAlias: {
          canonicalAnswerId: canonicalId,
          normalizedAlias: nAlias,
        },
      },
      update: {},
      create: {
        canonicalAnswerId: canonicalId,
        alias: rawAlias.trim(),
        normalizedAlias: nAlias,
        aliasType: 'SYNONYM',
        confidence: 1.0,
        isVerified: true,
      },
    });
  }

  const tierInfo = getRarityTier(intrinsicRarityScore);

  await prisma.questionAnswer.upsert({
    where: {
      questionId_canonicalAnswerId: {
        questionId,
        canonicalAnswerId: canonicalId,
      },
    },
    update: {
      intrinsicRarityScore,
      rarityTier: tierInfo.tier,
      pointValue: tierInfo.points,
      ...(explanation ? { rarityExplanation: explanation } : {}),
      sourceReference,
      isVerified: true,
    },
    create: {
      questionId,
      canonicalAnswerId: canonicalId,
      intrinsicRarityScore,
      rarityTier: tierInfo.tier,
      pointValue: tierInfo.points,
      rarityExplanation: explanation || `Curated ${tierInfo.label} answer for this prompt.`,
      isVerified: true,
      sourceReference,
    },
  });

  // Sync legacy AcceptedAnswer row for backward compatibility with existing admin screens
  await prisma.acceptedAnswer.upsert({
    where: {
      questionId_normalizedText: {
        questionId,
        normalizedText: norm,
      },
    },
    update: {
      displayText: displayText.trim(),
      aliases: normAliases,
    },
    create: {
      questionId,
      normalizedText: norm,
      displayText: displayText.trim(),
      aliases: normAliases,
      baselineWeight: 1.0,
    },
  });

  return canonicalId;
}

async function seedQuestions({ parentMap, subMap }) {
  const canonicalCache = new Map();
  let createdCount = 0;
  let updatedCount = 0;

  // Preload existing canonical answers into memory cache to avoid redundant round trips
  const existingCanonicals = await prisma.canonicalAnswer.findMany({
    select: { id: true, normalizedName: true },
  });
  for (const c of existingCanonicals) {
    canonicalCache.set(c.normalizedName, c.id);
  }

  // 1) Seed & upgrade legacy 80 questions with deterministic intrinsic rarity curves
  for (const q of QUESTIONS) {
    const categoryId = parentMap.get(q.category) || null;
    const existing = await prisma.question.findFirst({ where: { prompt: q.prompt } });

    let question;
    if (!existing) {
      question = await prisma.question.create({
        data: {
          prompt: q.prompt,
          category: q.category,
          categoryId,
          difficulty: q.difficulty,
          answerType: 'OPEN_ENDED',
          validationRules: { allowAliases: true, caseInsensitive: true, typoCorrection: true },
          isActive: true,
          isDailyEligible: true,
          rarityVersion: RARITY_VERSION,
        },
      });
      createdCount += 1;
    } else {
      question = await prisma.question.update({
        where: { id: existing.id },
        data: { categoryId, rarityVersion: RARITY_VERSION },
      });
      updatedCount += 1;
    }

    // Deduplicate answers keeping order (earlier entries = higher familiarity = lower intrinsic rarity)
    const deduped = [];
    const seen = new Map();
    for (const entry of q.answers) {
      const displayText = Array.isArray(entry) ? entry[0] : entry;
      const rawAliases = Array.isArray(entry) && Array.isArray(entry[1]) ? entry[1] : [];
      const norm = normalizeAnswer(displayText);
      if (!norm) continue;
      if (seen.has(norm)) {
        const prev = seen.get(norm);
        prev.aliases = Array.from(new Set([...prev.aliases, ...rawAliases]));
      } else {
        const item = { displayText, aliases: [...rawAliases] };
        seen.set(norm, item);
        deduped.push(item);
      }
    }

    for (let i = 0; i < deduped.length; i += 1) {
      const item = deduped[i];
      const intrinsicRarityScore = deriveLegacyIntrinsicRarity(i, deduped.length);
      await upsertQuestionAnswerEntry({
        canonicalCache,
        questionId: question.id,
        displayText: item.displayText,
        aliases: item.aliases,
        intrinsicRarityScore,
        sourceReference: 'deeper-legacy-curated-v2',
      });
    }
  }

  // 2) Seed new expanded & contextual-disambiguation questions with hand-curated scores
  let extraCreated = 0;
  let extraUpdated = 0;
  for (const q of EXTRA_QUESTIONS) {
    const categoryId = parentMap.get(q.category) || null;
    const subcategoryId = q.subcategory ? subMap.get(`${q.category}::${q.subcategory}`) || null : null;
    const existing = await prisma.question.findFirst({ where: { prompt: q.prompt } });

    let question;
    if (!existing) {
      question = await prisma.question.create({
        data: {
          prompt: q.prompt,
          category: q.category,
          categoryId,
          subcategoryId,
          difficulty: q.difficulty,
          answerType: 'OPEN_ENDED',
          validationRules: { allowAliases: true, caseInsensitive: true, typoCorrection: true },
          isActive: true,
          isDailyEligible: true,
          rarityVersion: RARITY_VERSION,
        },
      });
      extraCreated += 1;
    } else {
      question = await prisma.question.update({
        where: { id: existing.id },
        data: { categoryId, subcategoryId, rarityVersion: RARITY_VERSION },
      });
      extraUpdated += 1;
    }

    const seen = new Set();
    for (const ans of q.answers) {
      const norm = normalizeAnswer(ans.name);
      if (!norm || seen.has(norm)) continue;
      seen.add(norm);

      await upsertQuestionAnswerEntry({
        canonicalCache,
        questionId: question.id,
        displayText: ans.name,
        aliases: ans.aliases || [],
        intrinsicRarityScore: ans.rarity,
        explanation: ans.explanation || null,
        factualMetadata: ans.meta || null,
        sourceReference: ans.source || 'deeper-hand-curated-v2',
      });
    }
  }

  const [totalQ, totalCanonical, totalQA, totalAlias] = await Promise.all([
    prisma.question.count(),
    prisma.canonicalAnswer.count(),
    prisma.questionAnswer.count(),
    prisma.answerAlias.count(),
  ]);

  console.log(
    `Questions seeded: legacy (${createdCount} new / ${updatedCount} synced), extra (${extraCreated} new / ${extraUpdated} synced).`
  );
  console.log(
    `Totals in DB -> Questions: ${totalQ}, CanonicalAnswers: ${totalCanonical}, QuestionAnswers: ${totalQA}, AnswerAliases: ${totalAlias}`
  );
}

async function seedAchievements() {
  for (const ach of ACHIEVEMENTS) {
    await prisma.achievement.upsert({
      where: { code: ach.code },
      update: {
        name: ach.name,
        description: ach.description,
        icon: ach.icon,
        xpReward: ach.xpReward,
        criteria: ach.criteria,
      },
      create: ach,
    });
  }
  console.log(`Seeded ${ACHIEVEMENTS.length} achievements.`);
}

async function seedUsersAndBaselineDaily() {
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'Admin@Deeper2026!';
  const demoPassword = process.env.SEED_DEMO_PASSWORD || 'Explorer@2026!';
  const adminHash = await bcrypt.hash(adminPassword, 10);
  const demoHash = await bcrypt.hash(demoPassword, 10);

  await prisma.user.upsert({
    where: { email: 'admin@deeper.game' },
    update: { role: 'ADMIN' },
    create: {
      email: 'admin@deeper.game',
      username: 'commander_deeper',
      passwordHash: adminHash,
      role: 'ADMIN',
      profile: {
        create: {
          displayName: 'Commander',
          avatarId: 'cyan-pulsar',
          xp: 1200,
          level: 3,
          totalGames: 0,
        },
      },
    },
  });

  const seededUsers = [];
  for (const exp of DEMO_EXPLORERS) {
    const user = await prisma.user.upsert({
      where: { email: exp.email },
      update: {},
      create: {
        email: exp.email,
        username: exp.username,
        passwordHash: demoHash,
        role: 'USER',
        profile: {
          create: {
            displayName: exp.displayName,
            avatarId: exp.avatarId,
            xp: exp.xp,
            level: exp.level,
            currentStreak: exp.currentStreak,
            longestStreak: exp.longestStreak,
            totalGames: exp.totalGames,
            totalWins: exp.totalWins,
            totalCorrect: exp.totalCorrect,
            totalAnswers: exp.totalAnswers,
            totalRaritySum: exp.totalRaritySum,
            highestScore: exp.highestScore,
            highestRarity: exp.highestRarity,
          },
        },
      },
    });
    seededUsers.push({ user, meta: exp });
  }

  // Unlock corresponding achievements for demo explorers
  const allAchievements = await prisma.achievement.findMany();
  for (const { user, meta } of seededUsers) {
    const avgRarity = meta.totalCorrect > 0 ? meta.totalRaritySum / meta.totalCorrect : 0;
    for (const ach of allAchievements) {
      const c = ach.criteria || {};
      let earned = false;
      if (c.type === 'TOTAL_GAMES' && meta.totalGames >= c.value) earned = true;
      if (c.type === 'TOTAL_WINS' && meta.totalWins >= c.value) earned = true;
      if (c.type === 'CURRENT_STREAK' && meta.currentStreak >= c.value) earned = true;
      if (c.type === 'HIGHEST_RARITY' && meta.highestRarity >= c.value) earned = true;
      if (c.type === 'HIGHEST_SCORE' && meta.highestScore >= c.value) earned = true;
      if (c.type === 'AVG_RARITY' && meta.totalGames >= (c.minGames || 1) && avgRarity >= c.value) earned = true;

      if (earned) {
        await prisma.userAchievement.upsert({
          where: { userId_achievementId: { userId: user.id, achievementId: ach.id } },
          update: {},
          create: { userId: user.id, achievementId: ach.id },
        });
      }
    }
  }

  // Seed baseline Daily Dive participations using INTRINSIC rarity scores
  const dateKey = new Date().toISOString().slice(0, 10);
  const activeQuestions = await prisma.question.findMany({
    where: { isActive: true },
    include: {
      questionAnswers: {
        where: { isVerified: true },
        orderBy: { intrinsicRarityScore: 'asc' },
        include: { canonicalAnswer: true },
      },
    },
    orderBy: { id: 'asc' },
  });

  if (activeQuestions.length >= 7) {
    let challenge = await prisma.dailyChallenge.findUnique({ where: { dateKey } });
    if (!challenge) {
      const selected = seededShuffle(activeQuestions, `daily:${dateKey}`).slice(0, 7);
      challenge = await prisma.dailyChallenge.create({
        data: {
          dateKey,
          questionIds: selected.map((q) => q.id),
        },
      });
    }

    const questionMap = new Map(activeQuestions.map((q) => [q.id, q]));
    const existingCount = await prisma.dailyParticipation.count({ where: { challengeId: challenge.id } });
    if (existingCount === 0) {
      const answerPlanByExplorer = [
        [0, 1, 2, 0, 3, 1, 2],
        [1, 2, 4, 2, 5, 3, 4],
        [3, 4, 6, 5, 7, 4, 6],
        [5, 6, 8, 7, 9, 8, 8],
        [7, 9, 10, 8, 11, 10, 10],
        [10, 12, 13, 11, 14, 13, 12],
      ];

      for (let uIdx = 0; uIdx < seededUsers.length; uIdx += 1) {
        const { user } = seededUsers[uIdx];
        const session = await prisma.gameSession.create({
          data: {
            mode: 'DAILY',
            dailyChallengeId: challenge.id,
            status: 'COMPLETED',
            currentRoundNumber: 7,
            totalRounds: 7,
            roundDurationSec: 25,
            startedAt: new Date(Date.now() - (uIdx + 1) * 3600000),
            completedAt: new Date(Date.now() - (uIdx + 1) * 3600000 + 180000),
          },
        });

        let totalScore = 0;
        let raritySum = 0;
        let correctCount = 0;

        for (let rIdx = 0; rIdx < challenge.questionIds.length; rIdx += 1) {
          const qId = challenge.questionIds[rIdx];
          const q = questionMap.get(qId);
          if (!q || !q.questionAnswers.length) continue;

          const round = await prisma.gameRound.create({
            data: {
              sessionId: session.id,
              roundNumber: rIdx + 1,
              questionId: qId,
              status: 'COMPLETED',
              startedAt: session.startedAt,
              endsAt: new Date(session.startedAt.getTime() + 25000),
              completedAt: session.completedAt,
            },
          });

          const ansIndex = answerPlanByExplorer[uIdx][rIdx] % q.questionAnswers.length;
          const qa = q.questionAnswers[ansIndex];
          const scored = scoreIntrinsicAnswer({
            isValid: true,
            isSkipped: false,
            intrinsicRarityScore: qa.intrinsicRarityScore,
            pointValue: qa.pointValue,
          });

          await prisma.submission.create({
            data: {
              roundId: round.id,
              questionId: qId,
              userId: user.id,
              rawAnswer: qa.canonicalAnswer.canonicalName,
              normalizedAnswer: qa.canonicalAnswer.normalizedName,
              canonicalAnswerId: qa.canonicalAnswerId,
              validationStatus: 'EXACT',
              isValid: true,
              isSkipped: false,
              rarityScore: scored.rarityScore,
              rarityTier: scored.rarityTier,
              intrinsicPoints: scored.intrinsicPoints,
              pointsEarned: scored.pointsEarned,
              rarityVersion: scored.rarityVersion,
            },
          });

          totalScore += scored.pointsEarned;
          raritySum += scored.rarityScore;
          correctCount += 1;
        }

        const avgRarity = correctCount > 0 ? Math.round((raritySum / correctCount) * 10) / 10 : 0;
        const xpEarned = 80 + Math.round(totalScore / 10);

        await prisma.gameSession.update({
          where: { id: session.id },
          data: { finalDepth: Math.round(totalScore / 3) },
        });

        await prisma.dailyParticipation.create({
          data: {
            challengeId: challenge.id,
            userId: user.id,
            sessionId: session.id,
            status: 'COMPLETED',
            totalScore,
            averageRarity: avgRarity,
            correctCount,
            xpEarned,
            completedAt: session.completedAt,
          },
        });

        await prisma.score.create({
          data: {
            sessionId: session.id,
            userId: user.id,
            totalPoints: totalScore,
            correctCount,
            averageRarity: avgRarity,
            rank: uIdx + 1,
            isWinner: uIdx === 0,
            xpEarned,
          },
        });

        await prisma.gameHistory.create({
          data: {
            userId: user.id,
            sessionId: session.id,
            mode: 'DAILY',
            score: totalScore,
            averageRarity: avgRarity,
            correctCount,
            totalRounds: 7,
            rank: uIdx + 1,
            isWinner: uIdx === 0,
            xpEarned,
            playedAt: session.completedAt,
          },
        });
      }
    }
  }

  console.log('Seeded admin, demo explorers, and baseline intrinsic Daily Dive data.');
}

async function main() {
  console.log('Starting DEEPER v2-intrinsic database seed...');
  const taxonomy = await seedCategories();
  await seedQuestions(taxonomy);
  await seedAchievements();
  await seedUsersAndBaselineDaily();
  console.log('DEEPER database seed complete.');
}

main()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
