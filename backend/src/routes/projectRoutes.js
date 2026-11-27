const express = require('express');
const projectController = require('../controllers/projectController');
const { authenticate } = require('../middleware/auth');
const { authorize } = require('../middleware/rbac');
const validate = require('../middleware/validate');
const {
  createProjectSchema,
  updateProjectSchema,
  projectMemberSchema,
} = require('../validators/projectValidator');

const router = express.Router();

router.use(authenticate);

/**
 * @swagger
 * /api/projects:
 *   get:
 *     summary: List projects visible to current user
 *     tags: [Projects]
 *     responses:
 *       200: { description: Paginated projects with computed metrics }
 */
router.get('/', projectController.listProjects);

/**
 * @swagger
 * /api/projects:
 *   post:
 *     summary: Create a new project (Admin & Manager)
 *     tags: [Projects]
 *     responses:
 *       201: { description: Project created }
 */
router.post(
  '/',
  authorize('ADMIN', 'MANAGER'),
  validate(createProjectSchema),
  projectController.createProject
);

/**
 * @swagger
 * /api/projects/{id}:
 *   get:
 *     summary: Get project details, team members, and task statistics
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Project details }
 *       403: { description: Forbidden }
 *       404: { description: Project not found }
 */
router.get('/:id', projectController.getProjectById);

/**
 * @swagger
 * /api/projects/{id}:
 *   patch:
 *     summary: Update project details or reassign manager
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Project updated }
 */
router.patch(
  '/:id',
  authorize('ADMIN', 'MANAGER'),
  validate(updateProjectSchema),
  projectController.updateProject
);
router.put(
  '/:id',
  authorize('ADMIN', 'MANAGER'),
  validate(updateProjectSchema),
  projectController.updateProject
);

/**
 * @swagger
 * /api/projects/{id}/archive:
 *   patch:
 *     summary: Archive a project
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Project archived }
 */
router.patch('/:id/archive', authorize('ADMIN', 'MANAGER'), projectController.archiveProject);

/**
 * @swagger
 * /api/projects/{id}/members:
 *   post:
 *     summary: Add a member to a project
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       201: { description: Member added }
 */
router.post(
  '/:id/members',
  authorize('ADMIN', 'MANAGER'),
  validate(projectMemberSchema),
  projectController.addMember
);

/**
 * @swagger
 * /api/projects/{id}/members/{userId}:
 *   delete:
 *     summary: Remove a member from a project
 *     tags: [Projects]
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema: { type: string }
 *       - in: path
 *         name: userId
 *         required: true
 *         schema: { type: string }
 *     responses:
 *       200: { description: Member removed }
 */
router.delete(
  '/:id/members/:userId',
  authorize('ADMIN', 'MANAGER'),
  projectController.removeMember
);

module.exports = router;
