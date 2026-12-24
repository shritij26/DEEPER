const prisma = require('../config/prisma');
const { getStartOfUtcDay, getStartOfUtcWeek } = require('../utils/dates');
const { getRegionForXp } = require('../config/constants');

const getAllTimeLeaderboard = async ({ page = 1, limit = 15, currentUserId = null }) => {
  const skip = (page - 1) * limit;

  const [profiles, total] = await Promise.all([
    prisma.profile.findMany({
      where: { user: { role: 'USER' } },
      orderBy: [{ xp: 'desc' }, { totalWins: 'desc' }, { updatedAt: 'asc' }],
      skip,
      take: limit,
      include: {
        user: { select: { id: true, username: true } },
      },
    }),
    prisma.profile.count({ where: { user: { role: 'USER' } } }),
  ]);

  const entries = profiles.map((p, idx) => ({
    rank: skip + idx + 1,
    userId: p.userId,
    username: p.user.username,
    displayName: p.displayName,
    avatarId: p.avatarId,
    xp: p.xp,
    level: p.level,
    wins: p.totalWins,
    gamesPlayed: p.totalGames,
    averageRarity: p.totalCorrect > 0 ? Math.round((p.totalRaritySum / p.totalCorrect) * 10) / 10 : 0,
    region: getRegionForXp(p.xp).name,
    isCurrentUser: currentUserId === p.userId,
  }));

  let currentUserEntry = null;
  if (currentUserId) {
    const mine = await prisma.profile.findUnique({
      where: { userId: currentUserId },
      include: { user: { select: { id: true, username: true, role: true } } },
    });
    if (mine) {
      const ahead = await prisma.profile.count({
        where: {
          user: { role: 'USER' },
          xp: { gt: mine.xp },
        },
      });
      currentUserEntry = {
        rank: ahead + 1,
        userId: mine.userId,
        username: mine.user.username,
        displayName: mine.displayName,
        avatarId: mine.avatarId,
        xp: mine.xp,
        level: mine.level,
        wins: mine.totalWins,
        gamesPlayed: mine.totalGames,
        averageRarity: mine.totalCorrect > 0 ? Math.round((mine.totalRaritySum / mine.totalCorrect) * 10) / 10 : 0,
        region: getRegionForXp(mine.xp).name,
        isCurrentUser: true,
      };
    }
  }

  return {
    period: 'all-time',
    entries,
    currentUser: currentUserEntry,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const getTimeWindowLeaderboard = async ({ period, page = 1, limit = 15, currentUserId = null }) => {
  const since = period === 'daily' ? getStartOfUtcDay() : getStartOfUtcWeek();
  const skip = (page - 1) * limit;

  // Aggregate real GameHistory rows inside the time window via Prisma groupBy
  const grouped = await prisma.gameHistory.groupBy({
    by: ['userId'],
    where: {
      playedAt: { gte: since },
    },
    _sum: {
      xpEarned: true,
      score: true,
    },
    _avg: {
      averageRarity: true,
    },
    _count: {
      id: true,
    },
    orderBy: [{ _sum: { xpEarned: 'desc' } }, { _sum: { score: 'desc' } }],
  });

  const total = grouped.length;
  const pageSlice = grouped.slice(skip, skip + limit);
  const userIds = pageSlice.map((g) => g.userId);

  const [users, winGroups] = await Promise.all([
    userIds.length
      ? prisma.user.findMany({
          where: { id: { in: userIds } },
          select: { id: true, username: true, profile: true },
        })
      : [],
    userIds.length
      ? prisma.gameHistory.groupBy({
          by: ['userId'],
          where: { userId: { in: userIds }, playedAt: { gte: since }, isWinner: true },
          _count: { id: true },
        })
      : [],
  ]);

  const userMap = new Map(users.map((u) => [u.id, u]));
  const winsMap = new Map(winGroups.map((w) => [w.userId, w._count.id]));

  const entries = pageSlice.map((g, idx) => {
    const u = userMap.get(g.userId);
    const p = u?.profile;
    return {
      rank: skip + idx + 1,
      userId: g.userId,
      username: u?.username || 'explorer',
      displayName: p?.displayName || u?.username || 'Explorer',
      avatarId: p?.avatarId || 'orbit-violet',
      xp: g._sum.xpEarned || 0,
      totalScore: g._sum.score || 0,
      level: p?.level || 1,
      wins: winsMap.get(g.userId) || 0,
      gamesPlayed: g._count.id || 0,
      averageRarity: Math.round((g._avg.averageRarity || 0) * 10) / 10,
      region: getRegionForXp(p?.xp || 0).name,
      isCurrentUser: currentUserId === g.userId,
    };
  });

  let currentUserEntry = null;
  if (currentUserId) {
    const idx = grouped.findIndex((g) => g.userId === currentUserId);
    if (idx >= 0) {
      const g = grouped[idx];
      const u = await prisma.user.findUnique({
        where: { id: currentUserId },
        select: { username: true, profile: true },
      });
      const wins = await prisma.gameHistory.count({
        where: { userId: currentUserId, playedAt: { gte: since }, isWinner: true },
      });
      currentUserEntry = {
        rank: idx + 1,
        userId: currentUserId,
        username: u?.username || 'explorer',
        displayName: u?.profile?.displayName || u?.username || 'Explorer',
        avatarId: u?.profile?.avatarId || 'orbit-violet',
        xp: g._sum.xpEarned || 0,
        totalScore: g._sum.score || 0,
        level: u?.profile?.level || 1,
        wins,
        gamesPlayed: g._count.id || 0,
        averageRarity: Math.round((g._avg.averageRarity || 0) * 10) / 10,
        region: getRegionForXp(u?.profile?.xp || 0).name,
        isCurrentUser: true,
      };
    }
  }

  return {
    period,
    since: since.toISOString(),
    entries,
    currentUser: currentUserEntry,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const getLeaderboard = async ({ period = 'all-time', page = 1, limit = 15, currentUserId = null }) => {
  if (period === 'all-time') {
    return getAllTimeLeaderboard({ page, limit, currentUserId });
  }
  return getTimeWindowLeaderboard({ period, page, limit, currentUserId });
};

module.exports = { getLeaderboard };

