const prisma = require('../config/prisma');
const { getPaginationParams, buildPaginationMeta } = require('../utils/pagination');

const recordActivity = async ({
  userId = null,
  taskId = null,
  projectId = null,
  action,
  description,
  metadata = null,
  tx = null,
}) => {
  const db = tx || prisma;
  return db.activityLog.create({
    data: {
      userId,
      taskId,
      projectId,
      action,
      description,
      metadata: metadata || undefined,
    },
  });
};

const listActivityLogs = async (query = {}, currentUser) => {
  const { page, limit, skip } = getPaginationParams(query);
  const { action, projectId, taskId, userId, search } = query;

  const where = {};

  if (action) {
    where.action = action;
  }
  if (projectId) {
    where.projectId = projectId;
  }
  if (taskId) {
    where.taskId = taskId;
  }
  if (userId) {
    where.userId = userId;
  }
  if (search) {
    where.OR = [
      { description: { contains: search, mode: 'insensitive' } },
      { action: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Scope activity logs by role
  if (currentUser.role === 'MANAGER') {
    where.AND = [
      {
        OR: [
          { userId: currentUser.id },
          { project: { managerId: currentUser.id } },
          { project: { members: { some: { userId: currentUser.id } } } },
          { task: { project: { managerId: currentUser.id } } },
        ],
      },
    ];
  } else if (currentUser.role === 'EMPLOYEE') {
    where.AND = [
      {
        OR: [
          { userId: currentUser.id },
          { task: { assigneeId: currentUser.id } },
          { project: { members: { some: { userId: currentUser.id } } } },
        ],
      },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.activityLog.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true } },
        project: { select: { id: true, name: true } },
        task: { select: { id: true, title: true } },
      },
    }),
    prisma.activityLog.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
};

module.exports = {
  recordActivity,
  listActivityLogs,
};
