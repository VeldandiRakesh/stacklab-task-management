const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const activityLogService = require('../services/activityLogService');

const listActivityLogs = asyncHandler(async (req, res) => {
  const result = await activityLogService.listActivityLogs(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Activity logs fetched successfully',
    data: result.items,
    meta: result.meta,
  });
});

module.exports = {
  listActivityLogs,
};
