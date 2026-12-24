let ioInstance = null;

const setIo = (io) => {
  ioInstance = io;
};

const getIo = () => ioInstance;

const emitToRoom = (roomCode, event, payload) => {
  if (!ioInstance || !roomCode) return;
  ioInstance.to(`room:${roomCode.toUpperCase()}`).emit(event, payload);
};

module.exports = {
  setIo,
  getIo,
  emitToRoom,
};

