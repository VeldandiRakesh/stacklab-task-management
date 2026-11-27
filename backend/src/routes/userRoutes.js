const express = require('express');
const userController = require('../controllers/userController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const { createUserSchema, updateUserSchema } = require('../validators/userValidator');

const router = express.Router();

router.use(authenticate);

/**
 * @swagger
 * /api/users/directory:
 *   get:
 *     summary: List active users for project/task assignment (Admin & Manager)
 *     tags: [Users]
 *     responses:
 *       200: { description: Active users list }
 *       403: { description: Forbidden }
 */
router.get('/directory', authorize('ADMIN', 'MANAGER'), userController.getDirectory);

/**
 * @swagger
 * /api/users:
 *   get:
 *     summary: List all users with search, role filter and pagination (Admin only)
 *     tags: [Users]
 *     parameters:
 *       - in: query
 *         name: search
 *         schema: { type: string }
 *       - in: query
 *         name: role
 *         schema: { type: string, enum: [ADMIN, MANAGER, EMPLOYEE] }
 *       - in: query
 *         name: page
 *         schema: { type: integer }
 *       - in: query
 *         name: limit
 *         schema: { type: integer }
 *     responses:
 *       200: { description: Paginated users }
 *       403: { description: Forbidden }
 */
router.get('/', authorize('ADMIN'), userController.listUsers);

/**
 * @swagger
 * /api/users:
 *   post:
 *     summary: Create a new user (Admin only)
 *     tags: [Users]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [fullName, email, password]
 *             properties:
 *               fullName: { type: string }
 *               email: { type: string }
 *               password: { type: string }
 *               role: { type: string, enum: [ADMIN, MANAGER, EMPLOYEE] }
 *     responses:
 *       201: { description: User created }
 */
router.post('/', authorize('ADMIN'), validate(createUserSchema), userController.createUser);

/**
 * @swagger
 * /api/users/{id}:
 *   get:
 *     summary: Get user by ID (Admin only)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: User details }
 *       404: { description: User not found }
 */
router.get('/:id', authorize('ADMIN'), userController.getUserById);

/**
 * @swagger
 * /api/users/{id}:
 *   patch:
 *     summary: Update user details or role (Admin only)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: User updated }
 */
router.patch('/:id', authorize('ADMIN'), validate(updateUserSchema), userController.updateUser);
router.put('/:id', authorize('ADMIN'), validate(updateUserSchema), userController.updateUser);

/**
 * @swagger
 * /api/users/{id}/deactivate:
 *   patch:
 *     summary: Deactivate a user account (Admin only)
 *     tags: [Users]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: User deactivated }
 */
router.patch('/:id/deactivate', authorize('ADMIN'), userController.deactivateUser);
router.delete('/:id', authorize('ADMIN'), userController.deactivateUser);

module.exports = router;
