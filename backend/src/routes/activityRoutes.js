const express = require('express');
const activityController = require('../controllers/activityController');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

router.use(authenticate);

/**
 * @swagger
 * /api/activity:
 *   get:
 *     summary: List audit activity logs scoped to user role
 *     tags: [Activity]
 *     responses:
 *       200: { description: Paginated activity logs }
 */
router.get('/', activityController.listActivityLogs);

module.exports = router;
