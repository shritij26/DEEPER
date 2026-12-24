const dailyService = require('../services/dailyService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const getToday = asyncHandler(async (req, res) => {
  const data = await dailyService.getTodayOverview(req.user.id);
  sendSuccess(res, data);
});

const start = asyncHandler(async (req, res) => {
  const session = await dailyService.startDailyDive(req.user.id);
  sendSuccess(res, session, 201);
});

const getSession = asyncHandler(async (req, res) => {
  const data = await dailyService.getActiveDailySession(req.user.id);
  sendSuccess(res, data);
});

const submit = asyncHandler(async (req, res) => {
  const result = await dailyService.submitDailyAnswer(req.user.id, req.body);
  sendSuccess(res, result);
});

const getResults = asyncHandler(async (req, res) => {
  const results = await dailyService.getDailyResults(req.params.sessionId, req.user.id);
  sendSuccess(res, results);
});

module.exports = { getToday, start, getSession, submit, getResults };

