const sendSuccess = (res, { statusCode = 200, message = 'Success', data = null, meta = undefined } = {}) => {
  const payload = {
    success: true,
    message,
    data,
  };
  if (meta !== undefined) {
    payload.meta = meta;
  }
  return res.status(statusCode).json(payload);
};

const sendError = (res, { statusCode = 500, message = 'Internal server error', code = 'INTERNAL_ERROR', details = undefined } = {}) => {
  const payload = {
    success: false,
    message,
    code,
  };
  if (details !== undefined && details !== null) {
    payload.details = details;
  }
  return res.status(statusCode).json(payload);
};

module.exports = {
  sendSuccess,
  sendError,
};
