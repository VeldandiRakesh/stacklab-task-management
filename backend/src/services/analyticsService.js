const prisma = require('../config/prisma');

const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'COMPLETED'];
const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const buildDateFilter = (startDate, endDate) => {
  const filter = {};
  if (startDate) {
    const start = new Date(startDate);
    if (!Number.isNaN(start.getTime())) {
      filter.gte = start;
    }
  }
  if (endDate) {
    const end = new Date(endDate);
    if (!Number.isNaN(end.getTime())) {
      end.setUTCHours(23, 59, 59, 999);
      filter.lte = end;
    }
  }
  return Object.keys(filter).length > 0 ? filter : undefined;
};

const getAnalyticsDashboard = async (query = {}, currentUser) => {
  const { startDate, endDate, projectId } = query;
  const dateFilter = buildDateFilter(startDate, endDate);
  const now = new Date();

  const projectScopeWhere = {};
  const taskScopeWhere = {};

  if (projectId) {
    projectScopeWhere.id = projectId;
    taskScopeWhere.projectId = projectId;
  }

  if (dateFilter) {
    taskScopeWhere.createdAt = dateFilter;
  }

  if (currentUser.role === 'MANAGER') {
    projectScopeWhere.OR = [
      { managerId: currentUser.id },
      { members: { some: { userId: currentUser.id } } },
    ];
    taskScopeWhere.project = {
      OR: [
        { managerId: currentUser.id },
        { members: { some: { userId: currentUser.id } } },
      ],
    };
  } else if (currentUser.role === 'EMPLOYEE') {
    projectScopeWhere.members = { some: { userId: currentUser.id } };
    taskScopeWhere.assigneeId = currentUser.id;
  }

  const [
    totalUsers,
    activeUsers,
    totalProjects,
    activeProjects,
    totalTasks,
    completedTasks,
    inProgressTasks,
    overdueTasks,
    statusGroups,
    priorityGroups,
    projectsWithTasks,
    usersWithTasks,
  ] = await Promise.all([
    currentUser.role === 'ADMIN' ? prisma.user.count() : Promise.resolve(0),
    currentUser.role === 'ADMIN' ? prisma.user.count({ where: { isActive: true } }) : Promise.resolve(0),
    prisma.project.count({ where: projectScopeWhere }),
    prisma.project.count({ where: { ...projectScopeWhere, isArchived: false, status: 'ACTIVE' } }),
    prisma.task.count({ where: taskScopeWhere }),
    prisma.task.count({ where: { ...taskScopeWhere, status: 'COMPLETED' } }),
    prisma.task.count({ where: { ...taskScopeWhere, status: 'IN_PROGRESS' } }),
    prisma.task.count({
      where: {
        ...taskScopeWhere,
        status: { not: 'COMPLETED' },
        deadline: { lt: now },
      },
    }),
    prisma.task.groupBy({
      by: ['status'],
      where: taskScopeWhere,
      _count: { _all: true },
    }),
    prisma.task.groupBy({
      by: ['priority'],
      where: taskScopeWhere,
      _count: { _all: true },
    }),
    prisma.project.findMany({
      where: projectScopeWhere,
      select: {
        id: true,
        name: true,
        status: true,
        isArchived: true,
        tasks: {
          where: dateFilter ? { createdAt: dateFilter } : undefined,
          select: { id: true, status: true, deadline: true },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 20,
    }),
    currentUser.role === 'EMPLOYEE'
      ? prisma.user.findMany({
          where: { id: currentUser.id },
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
            assignedTasks: {
              where: taskScopeWhere,
              select: { id: true, status: true, deadline: true },
            },
          },
        })
      : prisma.user.findMany({
          where: {
            isActive: true,
            ...(currentUser.role === 'MANAGER'
              ? {
                  OR: [
                    { assignedTasks: { some: taskScopeWhere } },
                    { projectMemberships: { some: { project: projectScopeWhere } } },
                  ],
                }
              : {}),
          },
          select: {
            id: true,
            fullName: true,
            email: true,
            role: true,
            assignedTasks: {
              where: taskScopeWhere,
              select: { id: true, status: true, deadline: true },
            },
          },
          orderBy: { fullName: 'asc' },
          take: 50,
        }),
  ]);

  const pendingTasks = totalTasks - completedTasks;
  const completionRate = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  const statusMap = new Map(statusGroups.map((g) => [g.status, g._count._all]));
  const tasksByStatus = TASK_STATUSES.map((status) => ({
    status,
    count: statusMap.get(status) || 0,
  }));

  const priorityMap = new Map(priorityGroups.map((g) => [g.priority, g._count._all]));
  const tasksByPriority = TASK_PRIORITIES.map((priority) => ({
    priority,
    count: priorityMap.get(priority) || 0,
  }));

  const projectProgress = projectsWithTasks.map((proj) => {
    const total = proj.tasks.length;
    const completed = proj.tasks.filter((t) => t.status === 'COMPLETED').length;
    const overdue = proj.tasks.filter(
      (t) => t.status !== 'COMPLETED' && t.deadline && new Date(t.deadline) < now
    ).length;
    const progressPercentage = total > 0 ? Math.round((completed / total) * 100) : 0;

    return {
      projectId: proj.id,
      name: proj.name,
      status: proj.status,
      isArchived: proj.isArchived,
      totalTasks: total,
      completedTasks: completed,
      pendingTasks: total - completed,
      overdueTasks: overdue,
      progressPercentage,
    };
  });

  const tasksByEmployee = usersWithTasks
    .map((u) => {
      const total = u.assignedTasks.length;
      const completed = u.assignedTasks.filter((t) => t.status === 'COMPLETED').length;
      const inProgress = u.assignedTasks.filter((t) => t.status === 'IN_PROGRESS').length;
      const overdue = u.assignedTasks.filter(
        (t) => t.status !== 'COMPLETED' && t.deadline && new Date(t.deadline) < now
      ).length;
      const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

      return {
        userId: u.id,
        fullName: u.fullName,
        email: u.email,
        role: u.role,
        totalTasks: total,
        completedTasks: completed,
        inProgressTasks: inProgress,
        pendingTasks: total - completed,
        overdueTasks: overdue,
        completionRate: rate,
      };
    })
    .filter((item) => item.totalTasks > 0 || currentUser.role !== 'ADMIN' || item.role === 'EMPLOYEE');

  const employeePerformance = [...tasksByEmployee].sort((a, b) => {
    if (b.completedTasks !== a.completedTasks) {
      return b.completedTasks - a.completedTasks;
    }
    return b.completionRate - a.completionRate;
  });

  return {
    kpis: {
      totalUsers,
      activeUsers,
      totalProjects,
      activeProjects,
      totalTasks,
      completedTasks,
      pendingTasks,
      inProgressTasks,
      overdueTasks,
      completionRate,
    },
    tasksByStatus,
    tasksByPriority,
    tasksByEmployee,
    projectProgress,
    employeePerformance,
  };
};

module.exports = {
  getAnalyticsDashboard,
};
