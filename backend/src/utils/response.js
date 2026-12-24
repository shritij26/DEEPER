const sendSuccess = (res, data = null, statusCode = 200, meta = undefined) => {
  const payload = {
    success: true,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
};

const sendError = (res, error) => {
  const statusCode = error.statusCode || 500;
  const payload = {
    success: false,
    error: {
      code: error.code || 'INTERNAL_ERROR',
      message: error.message || 'An unexpected error occurred',
      ...(error.details ? { details: error.details } : {}),
    },
  };
  return res.status(statusCode).json(payload);
};

module.exports = { sendSuccess, sendError };

