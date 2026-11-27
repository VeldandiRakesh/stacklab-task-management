const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { getPaginationParams, buildPaginationMeta } = require('../utils/pagination');
const { recordActivity } = require('./activityLogService');

const parseDateOrNull = (val) => {
  if (!val) return null;
  const d = new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

const computeProjectMetrics = (tasks = []) => {
  const now = new Date();
  const totalTasks = tasks.length;
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED').length;
  const pendingTasks = tasks.filter((t) => t.status !== 'COMPLETED').length;
  const overdueTasks = tasks.filter(
    (t) => t.status !== 'COMPLETED' && t.deadline && new Date(t.deadline) < now
  ).length;
  const progressPercentage = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    totalTasks,
    completedTasks,
    pendingTasks,
    overdueTasks,
    progressPercentage,
  };
};

const ensureProjectAccess = (project, currentUser, { requireManage = false } = {}) => {
  if (currentUser.role === 'ADMIN') return;

  const isManager = project.managerId === currentUser.id;
  const isMember = project.members?.some((m) => m.userId === currentUser.id);

  if (requireManage) {
    if (currentUser.role === 'MANAGER' && isManager) return;
    throw new AppError('You do not have permission to modify this project', 403, 'FORBIDDEN');
  }

  if (currentUser.role === 'MANAGER' && (isManager || isMember)) return;
  if (currentUser.role === 'EMPLOYEE' && isMember) return;

  throw new AppError('You do not have access to this project', 403, 'FORBIDDEN');
};

const createProject = async (data, actor) => {
  let managerId = actor.id;
  if (data.managerId) {
    if (actor.role !== 'ADMIN' && data.managerId !== actor.id) {
      throw new AppError('Only admins can assign a different project manager', 403, 'FORBIDDEN');
    }
    const manager = await prisma.user.findUnique({ where: { id: data.managerId } });
    if (!manager || !manager.isActive) {
      throw new AppError('Selected manager was not found or is inactive', 400, 'INVALID_MANAGER');
    }
    if (!['ADMIN', 'MANAGER'].includes(manager.role)) {
      throw new AppError('Assigned project manager must have ADMIN or MANAGER role', 400, 'INVALID_MANAGER_ROLE');
    }
    managerId = data.managerId;
  }

  const uniqueMemberIds = Array.from(new Set([...(data.memberIds || []), managerId]));
  if (uniqueMemberIds.length > 0) {
    const validUsers = await prisma.user.findMany({
      where: { id: { in: uniqueMemberIds }, isActive: true },
      select: { id: true },
    });
    if (validUsers.length !== uniqueMemberIds.length) {
      throw new AppError('One or more selected team members are invalid or inactive', 400, 'INVALID_MEMBERS');
    }
  }

  const project = await prisma.$transaction(async (tx) => {
    const created = await tx.project.create({
      data: {
        name: data.name,
        description: data.description || null,
        status: data.status || 'ACTIVE',
        startDate: parseDateOrNull(data.startDate),
        endDate: parseDateOrNull(data.endDate),
        managerId,
        members: {
          create: uniqueMemberIds.map((userId) => ({ userId })),
        },
      },
      include: {
        manager: { select: { id: true, fullName: true, email: true, role: true } },
        members: {
          include: {
            user: { select: { id: true, fullName: true, email: true, role: true, isActive: true } },
          },
        },
        tasks: { select: { id: true, status: true, deadline: true } },
      },
    });

    await recordActivity({
      userId: actor.id,
      projectId: created.id,
      action: 'PROJECT_CREATED',
      description: `${actor.fullName} created project "${created.name}"`,
      metadata: { managerId, memberCount: uniqueMemberIds.length },
      tx,
    });

    return created;
  });

  const { tasks, ...rest } = project;
  return {
    ...rest,
    stats: computeProjectMetrics(tasks),
  };
};

const listProjects = async (query = {}, currentUser) => {
  const { page, limit, skip } = getPaginationParams(query);
  const { search, status, isArchived, managerId } = query;

  const where = {};

  if (status && ['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED'].includes(status)) {
    where.status = status;
  }
  if (isArchived !== undefined && isArchived !== '') {
    where.isArchived = isArchived === 'true' || isArchived === true;
  }
  if (managerId) {
    where.managerId = managerId;
  }
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { description: { contains: search, mode: 'insensitive' } },
    ];
  }

  // Enforce RBAC visibility
  if (currentUser.role === 'MANAGER') {
    where.AND = [
      {
        OR: [
          { managerId: currentUser.id },
          { members: { some: { userId: currentUser.id } } },
        ],
      },
    ];
  } else if (currentUser.role === 'EMPLOYEE') {
    where.AND = [
      {
        OR: [
          { members: { some: { userId: currentUser.id } } },
          { tasks: { some: { assigneeId: currentUser.id } } },
        ],
      },
    ];
  }

  const [projects, total] = await Promise.all([
    prisma.project.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        manager: { select: { id: true, fullName: true, email: true, role: true } },
        members: {
          include: {
            user: { select: { id: true, fullName: true, email: true, role: true } },
          },
        },
        tasks: { select: { id: true, status: true, deadline: true } },
      },
    }),
    prisma.project.count({ where }),
  ]);

  const items = projects.map(({ tasks, ...project }) => ({
    ...project,
    stats: computeProjectMetrics(tasks),
  }));

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
};

const getProjectById = async (id, currentUser) => {
  const project = await prisma.project.findUnique({
    where: { id },
    include: {
      manager: { select: { id: true, fullName: true, email: true, role: true } },
      members: {
        orderBy: { joinedAt: 'asc' },
        include: {
          user: { select: { id: true, fullName: true, email: true, role: true, isActive: true } },
        },
      },
      tasks: {
        orderBy: { createdAt: 'desc' },
        include: {
          assignee: { select: { id: true, fullName: true, email: true } },
        },
      },
    },
  });

  if (!project) {
    throw new AppError('Project not found', 404, 'NOT_FOUND');
  }

  ensureProjectAccess(project, currentUser);

  const stats = computeProjectMetrics(project.tasks);
  return {
    ...project,
    stats,
  };
};

const updateProject = async (id, data, actor) => {
  const existing = await prisma.project.findUnique({
    where: { id },
    include: { members: true },
  });

  if (!existing) {
    throw new AppError('Project not found', 404, 'NOT_FOUND');
  }

  ensureProjectAccess(existing, actor, { requireManage: true });

  if (data.managerId && data.managerId !== existing.managerId) {
    if (actor.role !== 'ADMIN') {
      throw new AppError('Only admins can reassign a project manager', 403, 'FORBIDDEN');
    }
    const newManager = await prisma.user.findUnique({ where: { id: data.managerId } });
    if (!newManager || !newManager.isActive || !['ADMIN', 'MANAGER'].includes(newManager.role)) {
      throw new AppError('Invalid project manager selected', 400, 'INVALID_MANAGER');
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const project = await tx.project.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.description !== undefined ? { description: data.description } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.startDate !== undefined ? { startDate: parseDateOrNull(data.startDate) } : {}),
        ...(data.endDate !== undefined ? { endDate: parseDateOrNull(data.endDate) } : {}),
        ...(data.managerId !== undefined ? { managerId: data.managerId } : {}),
        ...(data.isArchived !== undefined ? { isArchived: data.isArchived } : {}),
      },
      include: {
        manager: { select: { id: true, fullName: true, email: true, role: true } },
        members: {
          include: {
            user: { select: { id: true, fullName: true, email: true, role: true } },
          },
        },
        tasks: { select: { id: true, status: true, deadline: true } },
      },
    });

    if (data.managerId && data.managerId !== existing.managerId) {
      await tx.projectMember.upsert({
        where: { projectId_userId: { projectId: id, userId: data.managerId } },
        create: { projectId: id, userId: data.managerId },
        update: {},
      });
    }

    const isArchivalChange = data.isArchived !== undefined && data.isArchived !== existing.isArchived;
    await recordActivity({
      userId: actor.id,
      projectId: project.id,
      action: isArchivalChange && data.isArchived ? 'PROJECT_ARCHIVED' : 'PROJECT_UPDATED',
      description:
        isArchivalChange && data.isArchived
          ? `${actor.fullName} archived project "${project.name}"`
          : `${actor.fullName} updated project "${project.name}"`,
      metadata: { changes: data },
      tx,
    });

    return project;
  });

  const { tasks, ...rest } = updated;
  return {
    ...rest,
    stats: computeProjectMetrics(tasks),
  };
};

const archiveProject = async (id, actor) => {
  return updateProject(id, { isArchived: true }, actor);
};

const addProjectMember = async (projectId, userId, actor) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { members: true },
  });
  if (!project) {
    throw new AppError('Project not found', 404, 'NOT_FOUND');
  }

  ensureProjectAccess(project, actor, { requireManage: true });

  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user || !user.isActive) {
    throw new AppError('User not found or is inactive', 404, 'USER_NOT_FOUND');
  }

  const existingMember = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
  });
  if (existingMember) {
    throw new AppError('User is already a member of this project', 409, 'ALREADY_MEMBER');
  }

  const membership = await prisma.$transaction(async (tx) => {
    const member = await tx.projectMember.create({
      data: { projectId, userId },
      include: {
        user: { select: { id: true, fullName: true, email: true, role: true, isActive: true } },
      },
    });

    await recordActivity({
      userId: actor.id,
      projectId,
      action: 'PROJECT_MEMBER_ADDED',
      description: `${actor.fullName} added ${user.fullName} to project "${project.name}"`,
      metadata: { memberId: userId },
      tx,
    });

    return member;
  });

  return membership;
};

const removeProjectMember = async (projectId, userId, actor) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: { members: true },
  });
  if (!project) {
    throw new AppError('Project not found', 404, 'NOT_FOUND');
  }

  ensureProjectAccess(project, actor, { requireManage: true });

  if (project.managerId === userId) {
    throw new AppError('Cannot remove the project manager from project members', 400, 'CANNOT_REMOVE_MANAGER');
  }

  const existingMember = await prisma.projectMember.findUnique({
    where: { projectId_userId: { projectId, userId } },
    include: { user: { select: { fullName: true } } },
  });
  if (!existingMember) {
    throw new AppError('User is not a member of this project', 404, 'MEMBER_NOT_FOUND');
  }

  await prisma.$transaction(async (tx) => {
    await tx.projectMember.delete({
      where: { projectId_userId: { projectId, userId } },
    });

    await recordActivity({
      userId: actor.id,
      projectId,
      action: 'PROJECT_MEMBER_REMOVED',
      description: `${actor.fullName} removed ${existingMember.user.fullName} from project "${project.name}"`,
      metadata: { memberId: userId },
      tx,
    });
  });

  return { removedUserId: userId };
};

module.exports = {
  createProject,
  listProjects,
  getProjectById,
  updateProject,
  archiveProject,
  addProjectMember,
  removeProjectMember,
  computeProjectMetrics,
};
