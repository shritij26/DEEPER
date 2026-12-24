const multiplayerService = require('../services/multiplayerService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const listPublic = asyncHandler(async (_req, res) => {
  const rooms = await multiplayerService.listActivePublicRooms();
  sendSuccess(res, { rooms });
});

const create = asyncHandler(async (req, res) => {
  const room = await multiplayerService.createRoom(req.user, req.body);
  sendSuccess(res, { room }, 201);
});

const join = asyncHandler(async (req, res) => {
  const room = await multiplayerService.joinRoom(req.user, req.body);
  sendSuccess(res, { room });
});

const getRoom = asyncHandler(async (req, res) => {
  const room = await multiplayerService.getRoomState(req.params.roomCode, req.user.id);
  sendSuccess(res, { room });
});

const leave = asyncHandler(async (req, res) => {
  const room = await multiplayerService.leaveRoom(req.user.id, req.params.roomCode);
  sendSuccess(res, { room });
});

const start = asyncHandler(async (req, res) => {
  const room = await multiplayerService.startGame(req.user.id, req.params.roomCode);
  sendSuccess(res, { room });
});

const ready = asyncHandler(async (req, res) => {
  const room = await multiplayerService.setPlayerReady(
    req.user.id,
    req.params.roomCode,
    Boolean(req.body?.isReady)
  );
  sendSuccess(res, { room });
});

const kick = asyncHandler(async (req, res) => {
  const room = await multiplayerService.kickPlayer(
    req.user.id,
    req.params.roomCode,
    req.body?.targetUserId
  );
  sendSuccess(res, { room });
});

module.exports = { listPublic, create, join, getRoom, leave, start, ready, kick };

