const prisma = require('../config/prisma');
const { COSMIC_REGIONS, getRegionForXp } = require('../config/constants');
const { ConflictError, NotFoundError } = require('../utils/errors');
const dailyService = require('./dailyService');

const getDashboardData = async (userId) => {
  const [user, recentHistory, achievementsCount, unlockedAchievements, dailyOverview] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        username: true,
        email: true,
        role: true,
        createdAt: true,
        profile: true,
      },
    }),
    prisma.gameHistory.findMany({
      where: { userId },
      orderBy: { playedAt: 'desc' },
      take: 8,
    }),
    prisma.achievement.count(),
    prisma.userAchievement.findMany({
      where: { userId },
      include: { achievement: true },
      orderBy: { unlockedAt: 'desc' },
      take: 6,
    }),
    dailyService.getTodayOverview(userId),
  ]);

  if (!user || !user.profile) {
    throw new NotFoundError('Explorer profile not found.');
  }

  const globalAhead = await prisma.profile.count({
    where: {
      user: { role: 'USER' },
      xp: { gt: user.profile.xp },
    },
  });

  const avgRarity =
    user.profile.totalCorrect > 0
      ? Math.round((user.profile.totalRaritySum / user.profile.totalCorrect) * 10) / 10
      : 0;

  return {
    explorer: {
      id: user.id,
      username: user.username,
      role: user.role,
      displayName: user.profile.displayName,
      avatarId: user.profile.avatarId,
      level: user.profile.level,
      xp: user.profile.xp,
      currentStreak: user.profile.currentStreak,
      longestStreak: user.profile.longestStreak,
      totalGames: user.profile.totalGames,
      totalWins: user.profile.totalWins,
      highestScore: user.profile.highestScore,
      highestRarity: user.profile.highestRarity,
      averageRarity: avgRarity,
      globalRank: globalAhead + 1,
      region: getRegionForXp(user.profile.xp),
    },
    regions: COSMIC_REGIONS.map((region) => ({
      ...region,
      unlocked: user.profile.xp >= region.minXp,
    })),
    dailyDive: dailyOverview,
    recentHistory,
    achievements: {
      total: achievementsCount,
      unlockedCount: unlockedAchievements.length,
      items: unlockedAchievements.map((u) => ({
        ...u.achievement,
        unlockedAt: u.unlockedAt,
      })),
    },
  };
};

const getPublicProfile = async (username) => {
  const user = await prisma.user.findUnique({
    where: { username },
    select: {
      id: true,
      username: true,
      createdAt: true,
      profile: true,
      achievements: {
        include: { achievement: true },
        orderBy: { unlockedAt: 'desc' },
      },
      gameHistory: {
        orderBy: { playedAt: 'desc' },
        take: 12,
      },
    },
  });

  if (!user || !user.profile) {
    throw new NotFoundError('Explorer not found.');
  }

  const globalAhead = await prisma.profile.count({
    where: { user: { role: 'USER' }, xp: { gt: user.profile.xp } },
  });

  const avgRarity =
    user.profile.totalCorrect > 0
      ? Math.round((user.profile.totalRaritySum / user.profile.totalCorrect) * 10) / 10
      : 0;

  return {
    id: user.id,
    username: user.username,
    createdAt: user.createdAt,
    displayName: user.profile.displayName,
    avatarId: user.profile.avatarId,
    level: user.profile.level,
    xp: user.profile.xp,
    currentStreak: user.profile.currentStreak,
    longestStreak: user.profile.longestStreak,
    highestScore: user.profile.highestScore,
    highestRarity: user.profile.highestRarity,
    totalGames: user.profile.totalGames,
    totalWins: user.profile.totalWins,
    totalCorrect: user.profile.totalCorrect,
    averageRarity: avgRarity,
    globalRank: globalAhead + 1,
    region: getRegionForXp(user.profile.xp),
    regions: COSMIC_REGIONS.map((r) => ({ ...r, unlocked: user.profile.xp >= r.minXp })),
    recentMatches: user.gameHistory,
    achievements: user.achievements.map((ua) => ({
      ...ua.achievement,
      unlockedAt: ua.unlockedAt,
    })),
  };
};

const updateProfile = async (userId, { username, displayName, avatarId }) => {
  if (username) {
    const conflict = await prisma.user.findFirst({
      where: {
        username,
        NOT: { id: userId },
      },
    });
    if (conflict) {
      throw new ConflictError('That username is already taken.', 'USERNAME_TAKEN');
    }
  }

  await prisma.$transaction(async (tx) => {
    if (username) {
      await tx.user.update({ where: { id: userId }, data: { username } });
    }
    if (displayName || avatarId) {
      await tx.profile.update({
        where: { userId },
        data: {
          ...(displayName ? { displayName } : {}),
          ...(avatarId ? { avatarId } : {}),
        },
      });
    }
  });

  const updated = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      profile: true,
    },
  });

  return {
    ...updated,
    profile: {
      ...updated.profile,
      region: getRegionForXp(updated.profile.xp),
    },
  };
};

const getAllAchievements = async (userId) => {
  const [achievements, owned] = await Promise.all([
    prisma.achievement.findMany({ orderBy: { xpReward: 'asc' } }),
    userId
      ? prisma.userAchievement.findMany({ where: { userId } })
      : [],
  ]);

  const ownedMap = new Map(owned.map((o) => [o.achievementId, o.unlockedAt]));
  return achievements.map((a) => ({
    ...a,
    unlocked: ownedMap.has(a.id),
    unlockedAt: ownedMap.get(a.id) || null,
  }));
};

module.exports = {
  getDashboardData,
  getPublicProfile,
  updateProfile,
  getAllAchievements,
};

