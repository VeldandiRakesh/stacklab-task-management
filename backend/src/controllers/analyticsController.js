const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const analyticsService = require('../services/analyticsService');
const { runDeadlineCheckJob } = require('../jobs/taskDeadlineJob');

const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const analytics = await analyticsService.getAnalyticsDashboard(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Analytics fetched successfully',
    data: analytics,
  });
});

const triggerDeadlineCheck = asyncHandler(async (req, res) => {
  const summary = await runDeadlineCheckJob(new Date());
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Deadline check completed',
    data: summary,
  });
});

module.exports = {
  getDashboardAnalytics,
  triggerDeadlineCheck,
};
