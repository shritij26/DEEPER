const prisma = require('../config/prisma');
const { XP_CONFIG, getLevelForXp } = require('../config/constants');
const { getUtcDateKey, getYesterdayUtcDateKey } = require('../utils/dates');

/**
 * Central XP calculation & Achievement reward service.
 * Never awards XP from frontend-supplied values.
 * All DB mutations run inside the caller's Prisma transaction or standalone transaction.
 */
const calculateXpEarned = ({ mode, totalScore, isWinner = false, highestRarity = 0, streak = 0 }) => {
  const base =
    mode === 'DAILY'
      ? XP_CONFIG.DAILY_COMPLETION_BONUS
      : XP_CONFIG.MULTIPLAYER_COMPLETION_BONUS;
  const scoreBonus = Math.round(Math.max(0, Number(totalScore) || 0) / XP_CONFIG.SCORE_XP_DIVISOR);
  const winBonus = mode === 'MULTIPLAYER' && isWinner ? XP_CONFIG.MULTIPLAYER_WIN_BONUS : 0;
  const rarityBonus = highestRarity >= XP_CONFIG.HIGH_RARITY_THRESHOLD ? XP_CONFIG.HIGH_RARITY_BONUS : 0;
  const streakBonus =
    mode === 'DAILY'
      ? Math.min(XP_CONFIG.MAX_STREAK_BONUS, Math.max(0, streak) * XP_CONFIG.STREAK_BONUS_PER_DAY)
      : 0;

  return base + scoreBonus + winBonus + rarityBonus + streakBonus;
};

const evaluateAndAwardAchievements = async (tx, userId, profile) => {
  const achievements = await tx.achievement.findMany();
  const existing = await tx.userAchievement.findMany({
    where: { userId },
    select: { achievementId: true },
  });
  const ownedIds = new Set(existing.map((e) => e.achievementId));

  const avgRarity =
    profile.totalCorrect > 0 ? profile.totalRaritySum / profile.totalCorrect : 0;

  const newlyUnlocked = [];
  let bonusXp = 0;

  for (const ach of achievements) {
    if (ownedIds.has(ach.id)) continue;
    const criteria = ach.criteria || {};
    let unlocked = false;

    switch (criteria.type) {
      case 'TOTAL_GAMES':
        unlocked = profile.totalGames >= Number(criteria.value || 1);
        break;
      case 'TOTAL_WINS':
        unlocked = profile.totalWins >= Number(criteria.value || 1);
        break;
      case 'CURRENT_STREAK':
        unlocked = profile.currentStreak >= Number(criteria.value || 1);
        break;
      case 'HIGHEST_RARITY':
        unlocked = profile.highestRarity >= Number(criteria.value || 75);
        break;
      case 'HIGHEST_SCORE':
        unlocked = profile.highestScore >= Number(criteria.value || 1200);
        break;
      case 'AVG_RARITY':
        unlocked =
          profile.totalGames >= Number(criteria.minGames || 3) &&
          avgRarity >= Number(criteria.value || 65);
        break;
      default:
        break;
    }

    if (unlocked) {
      await tx.userAchievement.create({
        data: { userId, achievementId: ach.id },
      });
      newlyUnlocked.push(ach);
      bonusXp += ach.xpReward || 0;
    }
  }

  if (bonusXp > 0) {
    const newXp = profile.xp + bonusXp;
    await tx.profile.update({
      where: { userId },
      data: {
        xp: newXp,
        level: getLevelForXp(newXp),
      },
    });
  }

  return { newlyUnlocked, bonusXp };
};

/**
 * Updates profile stats, streak (for Daily Dive), XP, level, and checks achievements atomically.
 */
const applyGameRewardsTx = async (
  tx,
  {
    userId,
    mode,
    totalScore,
    correctCount,
    totalAnswers,
    raritySum,
    highestRarity,
    isWinner = false,
    dateKey = getUtcDateKey(),
  }
) => {
  const profile = await tx.profile.findUnique({ where: { userId } });
  if (!profile) {
    throw new Error(`Profile missing for user ${userId}`);
  }

  let newStreak = profile.currentStreak;
  let newLongestStreak = profile.longestStreak;
  let newLastDailyDate = profile.lastDailyDate;

  if (mode === 'DAILY') {
    const yesterdayKey = getYesterdayUtcDateKey(new Date(`${dateKey}T00:00:00.000Z`));
    if (profile.lastDailyDate === dateKey) {
      // Already counted today
      newStreak = profile.currentStreak;
    } else if (profile.lastDailyDate === yesterdayKey) {
      newStreak = profile.currentStreak + 1;
    } else {
      newStreak = 1;
    }
    newLongestStreak = Math.max(profile.longestStreak, newStreak);
    newLastDailyDate = dateKey;
  }

  const xpEarned = calculateXpEarned({
    mode,
    totalScore,
    isWinner,
    highestRarity,
    streak: newStreak,
  });

  const nextXp = profile.xp + xpEarned;
  const updatedProfile = await tx.profile.update({
    where: { userId },
    data: {
      xp: nextXp,
      level: getLevelForXp(nextXp),
      currentStreak: newStreak,
      longestStreak: newLongestStreak,
      lastDailyDate: newLastDailyDate,
      totalGames: { increment: 1 },
      totalWins: isWinner ? { increment: 1 } : undefined,
      totalCorrect: { increment: correctCount },
      totalAnswers: { increment: totalAnswers },
      totalRaritySum: { increment: raritySum },
      highestScore: Math.max(profile.highestScore, totalScore),
      highestRarity: Math.max(profile.highestRarity, highestRarity),
    },
  });

  const { newlyUnlocked, bonusXp } = await evaluateAndAwardAchievements(tx, userId, updatedProfile);

  return {
    xpEarned,
    achievementBonusXp: bonusXp,
    newlyUnlocked,
    profile: {
      ...updatedProfile,
      xp: updatedProfile.xp + bonusXp,
      level: getLevelForXp(updatedProfile.xp + bonusXp),
    },
  };
};

module.exports = {
  calculateXpEarned,
  evaluateAndAwardAchievements,
  applyGameRewardsTx,
};

