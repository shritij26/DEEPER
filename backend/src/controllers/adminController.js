const adminService = require('../services/adminService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const listQuestions = asyncHandler(async (req, res) => {
  const data = await adminService.getQuestions(req.query);
  sendSuccess(res, data);
});

const createQuestion = asyncHandler(async (req, res) => {
  const question = await adminService.createQuestion(req.body);
  sendSuccess(res, { question }, 201);
});

const updateQuestion = asyncHandler(async (req, res) => {
  const question = await adminService.updateQuestion(req.params.id, req.body);
  sendSuccess(res, { question });
});

const deleteQuestion = asyncHandler(async (req, res) => {
  const result = await adminService.deleteQuestion(req.params.id);
  sendSuccess(res, { result });
});

const addAcceptedAnswer = asyncHandler(async (req, res) => {
  const answer = await adminService.addAcceptedAnswer(req.params.id, req.body);
  sendSuccess(res, { answer }, 201);
});

const reviewUnrecognized = asyncHandler(async (req, res) => {
  const entry = await adminService.reviewUnrecognizedAnswer(req.params.id, req.body);
  sendSuccess(res, { entry });
});

const getAnalytics = asyncHandler(async (_req, res) => {
  const analytics = await adminService.getAnalytics();
  sendSuccess(res, analytics);
});

module.exports = {
  listQuestions,
  createQuestion,
  updateQuestion,
  deleteQuestion,
  addAcceptedAnswer,
  reviewUnrecognized,
  getAnalytics,
};

