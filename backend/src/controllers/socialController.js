const profileService = require('../services/profileService');
const leaderboardService = require('../services/leaderboardService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const getDashboard = asyncHandler(async (req, res) => {
  const data = await profileService.getDashboardData(req.user.id);
  sendSuccess(res, data);
});

const getLeaderboard = asyncHandler(async (req, res) => {
  const data = await leaderboardService.getLeaderboard({
    period: req.query.period,
    page: req.query.page,
    limit: req.query.limit,
    currentUserId: req.user?.id || null,
  });
  sendSuccess(res, data);
});

const getPublicProfile = asyncHandler(async (req, res) => {
  const profile = await profileService.getPublicProfile(req.params.username);
  sendSuccess(res, { profile });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await profileService.updateProfile(req.user.id, req.body);
  sendSuccess(res, { user });
});

const getAchievements = asyncHandler(async (req, res) => {
  const achievements = await profileService.getAllAchievements(req.user?.id || null);
  sendSuccess(res, { achievements });
});

module.exports = {
  getDashboard,
  getLeaderboard,
  getPublicProfile,
  updateProfile,
  getAchievements,
};

