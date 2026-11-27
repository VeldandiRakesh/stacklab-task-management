const express = require('express');
const taskController = require('../controllers/taskController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const {
  createTaskSchema,
  updateTaskSchema,
  updateTaskStatusSchema,
} = require('../validators/taskValidator');

const router = express.Router();

router.use(authenticate);

/**
 * @swagger
 * /api/tasks:
 *   get:
 *     summary: List tasks with filters, search, sorting, and pagination
 *     tags: [Tasks]
 *     responses:
 *       200: { description: Paginated tasks }
 */
router.get('/', taskController.listTasks);

/**
 * @swagger
 * /api/tasks:
 *   post:
 *     summary: Create and optionally assign a task (Admin & Manager)
 *     tags: [Tasks]
 *     responses:
 *       201: { description: Task created }
 */
router.post(
  '/',
  authorize('ADMIN', 'MANAGER'),
  validate(createTaskSchema),
  taskController.createTask
);

/**
 * @swagger
 * /api/tasks/{id}:
 *   get:
 *     summary: Get task by ID
 *     tags: [Tasks]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Task details }
 *       403: { description: Forbidden }
 *       404: { description: Not found }
 */
router.get('/:id', taskController.getTaskById);

/**
 * @swagger
 * /api/tasks/{id}:
 *   patch:
 *     summary: Update task with optimistic locking (version required)
 *     tags: [Tasks]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Task updated }
 *       409: { description: Optimistic locking conflict }
 */
router.patch('/:id', validate(updateTaskSchema), taskController.updateTask);
router.put('/:id', validate(updateTaskSchema), taskController.updateTask);

/**
 * @swagger
 * /api/tasks/{id}/status:
 *   patch:
 *     summary: Update task status with optimistic locking (version required)
 *     tags: [Tasks]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Status updated }
 *       409: { description: Optimistic locking conflict }
 */
router.patch('/:id/status', validate(updateTaskStatusSchema), taskController.updateTaskStatus);

/**
 * @swagger
 * /api/tasks/{id}:
 *   delete:
 *     summary: Delete a task (Admin & Manager)
 *     tags: [Tasks]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Task deleted }
 */
router.delete('/:id', authorize('ADMIN', 'MANAGER'), taskController.deleteTask);

module.exports = router;
