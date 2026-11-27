const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');

const router = express.Router();

router.use(authenticate);

/**
 * @swagger
 * /api/analytics:
 *   get:
 *     summary: Get real PostgreSQL-aggregated dashboard metrics and chart data
 *     tags: [Analytics]
 *     parameters:
 *       - in: query
 *         name: startDate
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: endDate
 *         schema: { type: string, format: date }
 *       - in: query
 *         name: projectId
 *         schema: { type: string }
 *     responses:
 *       200: { description: Analytics payload }
 */
router.get('/', analyticsController.getDashboardAnalytics);

/**
 * @swagger
 * /api/analytics/run-deadline-check:
 *   post:
 *     summary: Manually trigger overdue and approaching deadline check job (Admin only)
 *     tags: [Analytics]
 *     responses:
 *       200: { description: Job execution summary }
 */
router.post('/run-deadline-check', authorize('ADMIN'), analyticsController.triggerDeadlineCheck);

module.exports = router;
