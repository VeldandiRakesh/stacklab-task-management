const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { getPaginationParams, buildPaginationMeta } = require('../utils/pagination');
const { recordActivity } = require('./activityLogService');
const { createNotification } = require('./notificationService');

const TASK_INCLUDE = {
  project: {
    select: {
      id: true,
      name: true,
      managerId: true,
      status: true,
      isArchived: true,
    },
  },
  assignee: {
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
    },
  },
  createdBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
      role: true,
    },
  },
};

const enrichTask = (task) => {
  const now = new Date();
  const isOverdue = Boolean(
    task.status !== 'COMPLETED' && task.deadline && new Date(task.deadline) < now
  );
  return {
    ...task,
    isOverdue,
  };
};

const parseDateOrNull = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

const canManageProject = (project, user) => {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'MANAGER' && project.managerId === user.id) return true;
  return false;
};

const canViewTask = (task, user) => {
  if (user.role === 'ADMIN') return true;
  if (user.role === 'MANAGER') {
    return (
      task.project.managerId === user.id ||
      task.assigneeId === user.id ||
      task.createdById === user.id
    );
  }
  return task.assigneeId === user.id;
};

const createTask = async (data, actor) => {
  const project = await prisma.project.findUnique({ where: { id: data.projectId } });
  if (!project) {
    throw new AppError('Project not found', 404, 'PROJECT_NOT_FOUND');
  }
  if (project.isArchived) {
    throw new AppError('Cannot create tasks in an archived project', 400, 'PROJECT_ARCHIVED');
  }

  if (!canManageProject(project, actor)) {
    throw new AppError('You do not have permission to create tasks in this project', 403, 'FORBIDDEN');
  }

  if (data.assigneeId) {
    const assignee = await prisma.user.findUnique({ where: { id: data.assigneeId } });
    if (!assignee || !assignee.isActive) {
      throw new AppError('Assigned user was not found or is inactive', 400, 'INVALID_ASSIGNEE');
    }
  }

  const isCompleted = data.status === 'COMPLETED';

  const created = await prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: {
        title: data.title,
        description: data.description || null,
        projectId: data.projectId,
        assigneeId: data.assigneeId || null,
        createdById: actor.id,
        deadline: parseDateOrNull(data.deadline),
        priority: data.priority || 'MEDIUM',
        status: data.status || 'TODO',
        version: 1,
        completedAt: isCompleted ? new Date() : null,
      },
      include: TASK_INCLUDE,
    });

    if (data.assigneeId) {
      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId: data.projectId, userId: data.assigneeId } },
        create: { projectId: data.projectId, userId: data.assigneeId },
        update: {},
      });

      await createNotification({
        userId: data.assigneeId,
        taskId: task.id,
        title: 'New Task Assigned',
        message: `You have been assigned to "${task.title}" in project "${project.name}".`,
        type: 'TASK_ASSIGNED',
        tx,
      });

      await recordActivity({
        userId: actor.id,
        taskId: task.id,
        projectId: project.id,
        action: 'TASK_ASSIGNED',
        description: `${actor.fullName} assigned "${task.title}" to ${task.assignee.fullName}`,
        metadata: { assigneeId: data.assigneeId, priority: task.priority },
        tx,
      });
    }

    await recordActivity({
      userId: actor.id,
      taskId: task.id,
      projectId: project.id,
      action: 'TASK_CREATED',
      description: `${actor.fullName} created task "${task.title}"`,
      metadata: { status: task.status, priority: task.priority },
      tx,
    });

    return task;
  });

  return enrichTask(created);
};

const listTasks = async (query = {}, currentUser) => {
  const { page, limit, skip } = getPaginationParams(query);
  const {
    search,
    status,
    priority,
    assigneeId,
    projectId,
    overdue,
    sortBy = 'createdAt',
    sortOrder = 'desc',
  } = query;

  const where = {};

  if (status && ['TODO', 'IN_PROGRESS', 'REVIEW', 'COMPLETED'].includes(status)) {
    where.status = status;
  }
  if (priority && ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].includes(priority)) {
    where.priority = priority;
  }
  if (assigneeId) {
    where.assigneeId = assigneeId;
  }
  if (projectId) {
    where.projectId = projectId;
  }
  if (overdue === 'true' || overdue === true) {
    where.status = { not: 'COMPLETED' };
    where.deadline = { lt: new Date() };
  }
  if (search) {
    where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (currentUser.role === 'MANAGER') {
    where.AND = [
      {
        OR: [
          { project: { managerId: currentUser.id } },
          { project: { members: { some: { userId: currentUser.id } } } },
          { assigneeId: currentUser.id },
        ],
      },
    ];
  } else if (currentUser.role === 'EMPLOYEE') {
    where.AND = [{ assigneeId: currentUser.id }];
  }

  const allowedSortFields = ['createdAt', 'updatedAt', 'deadline', 'priority', 'status', 'title'];
  const orderField = allowedSortFields.includes(sortBy) ? sortBy : 'createdAt';
  const orderDirection = sortOrder === 'asc' ? 'asc' : 'desc';

  const [tasks, total] = await Promise.all([
    prisma.task.findMany({
      where,
      skip,
      take: limit,
      orderBy: { [orderField]: orderDirection },
      include: TASK_INCLUDE,
    }),
    prisma.task.count({ where }),
  ]);

  return {
    items: tasks.map(enrichTask),
    meta: buildPaginationMeta(total, page, limit),
  };
};

const getTaskById = async (id, currentUser) => {
  const task = await prisma.task.findUnique({
    where: { id },
    include: TASK_INCLUDE,
  });

  if (!task) {
    throw new AppError('Task not found', 404, 'NOT_FOUND');
  }

  if (!canViewTask(task, currentUser)) {
    throw new AppError('You do not have permission to view this task', 403, 'FORBIDDEN');
  }

  return enrichTask(task);
};

const updateTask = async (id, data, actor) => {
  const existing = await prisma.task.findUnique({
    where: { id },
    include: TASK_INCLUDE,
  });

  if (!existing) {
    throw new AppError('Task not found', 404, 'NOT_FOUND');
  }

  // Enforce RBAC
  const isManagerOrAdmin = canManageProject(existing.project, actor);
  if (!isManagerOrAdmin) {
    if (actor.role === 'EMPLOYEE' && existing.assigneeId === actor.id) {
      const nonStatusKeys = Object.keys(data).filter(
        (key) => key !== 'status' && key !== 'version' && data[key] !== undefined
      );
      if (nonStatusKeys.length > 0) {
        throw new AppError(
          'Employees can only update the status of their assigned tasks',
          403,
          'FORBIDDEN'
        );
      }
    } else {
      throw new AppError('You do not have permission to update this task', 403, 'FORBIDDEN');
    }
  }

  if (data.projectId && data.projectId !== existing.projectId) {
    const targetProject = await prisma.project.findUnique({ where: { id: data.projectId } });
    if (!targetProject || targetProject.isArchived) {
      throw new AppError('Target project not found or archived', 400, 'INVALID_PROJECT');
    }
    if (!canManageProject(targetProject, actor)) {
      throw new AppError('You cannot move tasks to a project you do not manage', 403, 'FORBIDDEN');
    }
  }

  if (data.assigneeId !== undefined && data.assigneeId !== null) {
    const assignee = await prisma.user.findUnique({ where: { id: data.assigneeId } });
    if (!assignee || !assignee.isActive) {
      throw new AppError('Assigned user was not found or is inactive', 400, 'INVALID_ASSIGNEE');
    }
  }

  // Prepare atomic update fields
  const updateData = {
    version: { increment: 1 },
  };

  if (data.title !== undefined) updateData.title = data.title;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.projectId !== undefined) updateData.projectId = data.projectId;
  if (data.assigneeId !== undefined) updateData.assigneeId = data.assigneeId;
  if (data.deadline !== undefined) updateData.deadline = parseDateOrNull(data.deadline);
  if (data.priority !== undefined) updateData.priority = data.priority;

  if (data.status !== undefined) {
    updateData.status = data.status;
    if (data.status === 'COMPLETED' && existing.status !== 'COMPLETED') {
      updateData.completedAt = new Date();
    } else if (data.status !== 'COMPLETED' && existing.status === 'COMPLETED') {
      updateData.completedAt = null;
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    // Atomic optimistic locking check and increment
    const result = await tx.task.updateMany({
      where: {
        id,
        version: data.version,
      },
      data: updateData,
    });

    if (result.count === 0) {
      const latest = await tx.task.findUnique({
        where: { id },
        select: { id: true, version: true, updatedAt: true },
      });
      throw new AppError(
        'This task was modified by another user. Please refresh the latest version before saving.',
        409,
        'OPTIMISTIC_LOCK_CONFLICT',
        {
          expectedVersion: data.version,
          currentVersion: latest ? latest.version : null,
          updatedAt: latest ? latest.updatedAt : null,
        }
      );
    }

    const task = await tx.task.findUnique({
      where: { id },
      include: TASK_INCLUDE,
    });

    // Ensure new assignee is a project member
    if (data.assigneeId) {
      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId: task.projectId, userId: data.assigneeId } },
        create: { projectId: task.projectId, userId: data.assigneeId },
        update: {},
      });
    }

    // Notifications for assignment / reassignment
    if (data.assigneeId !== undefined && data.assigneeId && data.assigneeId !== existing.assigneeId) {
      const isReassignment = Boolean(existing.assigneeId);
      await createNotification({
        userId: data.assigneeId,
        taskId: task.id,
        title: isReassignment ? 'Task Reassigned to You' : 'Task Assigned to You',
        message: `Task "${task.title}" in "${task.project.name}" has been ${
          isReassignment ? 'reassigned' : 'assigned'
        } to you.`,
        type: isReassignment ? 'TASK_REASSIGNED' : 'TASK_ASSIGNED',
        tx,
      });

      await recordActivity({
        userId: actor.id,
        taskId: task.id,
        projectId: task.projectId,
        action: isReassignment ? 'TASK_REASSIGNED' : 'TASK_ASSIGNED',
        description: `${actor.fullName} ${isReassignment ? 'reassigned' : 'assigned'} "${task.title}" to ${task.assignee.fullName}`,
        metadata: { previousAssigneeId: existing.assigneeId, newAssigneeId: data.assigneeId },
        tx,
      });
    }

    // Status change & completion notifications/logs
    if (data.status !== undefined && data.status !== existing.status) {
      const isCompleted = data.status === 'COMPLETED';
      await recordActivity({
        userId: actor.id,
        taskId: task.id,
        projectId: task.projectId,
        action: isCompleted ? 'TASK_COMPLETED' : 'TASK_STATUS_CHANGED',
        description: isCompleted
          ? `${actor.fullName} completed task "${task.title}"`
          : `${actor.fullName} moved "${task.title}" from ${existing.status} to ${data.status}`,
        metadata: { fromStatus: existing.status, toStatus: data.status },
        tx,
      });

      if (isCompleted) {
        const recipients = new Set([task.project.managerId, task.createdById].filter(Boolean));
        for (const recipientId of recipients) {
          if (recipientId !== actor.id) {
            await createNotification({
              userId: recipientId,
              taskId: task.id,
              title: 'Task Completed',
              message: `${actor.fullName} marked task "${task.title}" as COMPLETED.`,
              type: 'TASK_COMPLETED',
              tx,
            });
          }
        }
      }
    } else {
      await recordActivity({
        userId: actor.id,
        taskId: task.id,
        projectId: task.projectId,
        action: 'TASK_UPDATED',
        description: `${actor.fullName} updated task "${task.title}"`,
        metadata: { version: task.version },
        tx,
      });
    }

    return task;
  });

  return enrichTask(updated);
};

const updateTaskStatus = async (id, { status, version }, actor) => {
  return updateTask(id, { status, version }, actor);
};

const deleteTask = async (id, actor) => {
  const existing = await prisma.task.findUnique({
    where: { id },
    include: { project: true },
  });

  if (!existing) {
    throw new AppError('Task not found', 404, 'NOT_FOUND');
  }

  if (!canManageProject(existing.project, actor)) {
    throw new AppError('You do not have permission to delete this task', 403, 'FORBIDDEN');
  }

  await prisma.$transaction(async (tx) => {
    await recordActivity({
      userId: actor.id,
      projectId: existing.projectId,
      action: 'TASK_DELETED',
      description: `${actor.fullName} deleted task "${existing.title}"`,
      metadata: { deletedTaskId: existing.id, title: existing.title },
      tx,
    });

    await tx.task.delete({ where: { id } });
  });

  return { deletedId: id };
};

module.exports = {
  createTask,
  listTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
  enrichTask,
};
