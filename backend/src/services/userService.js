const bcrypt = require('bcryptjs');
const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { getPaginationParams, buildPaginationMeta } = require('../utils/pagination');
const { recordActivity } = require('./activityLogService');

const USER_PUBLIC_SELECT = {
  id: true,
  fullName: true,
  email: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
};

const createUser = async (data, actor) => {
  const existing = await prisma.user.findUnique({ where: { email: data.email } });
  if (existing) {
    throw new AppError('A user with this email already exists', 409, 'EMAIL_EXISTS');
  }

  const hashedPassword = await bcrypt.hash(data.password, 10);

  const created = await prisma.$transaction(async (tx) => {
    const user = await tx.user.create({
      data: {
        fullName: data.fullName,
        email: data.email,
        password: hashedPassword,
        role: data.role || 'EMPLOYEE',
        isActive: data.isActive !== undefined ? data.isActive : true,
      },
      select: USER_PUBLIC_SELECT,
    });

    await recordActivity({
      userId: actor.id,
      action: 'USER_CREATED',
      description: `${actor.fullName} created user ${user.fullName} (${user.role})`,
      metadata: { targetUserId: user.id, role: user.role },
      tx,
    });

    return user;
  });

  return created;
};

const listUsers = async (query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const { search, role, isActive } = query;

  const where = {};
  if (role && ['ADMIN', 'MANAGER', 'EMPLOYEE'].includes(role)) {
    where.role = role;
  }
  if (isActive !== undefined && isActive !== '') {
    where.isActive = isActive === 'true' || isActive === true;
  }
  if (search) {
    where.OR = [
      { fullName: { contains: search, mode: 'insensitive' } },
      { email: { contains: search, mode: 'insensitive' } },
    ];
  }

  const [items, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        ...USER_PUBLIC_SELECT,
        _count: {
          select: {
            assignedTasks: true,
            managedProjects: true,
            projectMemberships: true,
          },
        },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
};

const getUserById = async (id) => {
  const user = await prisma.user.findUnique({
    where: { id },
    select: {
      ...USER_PUBLIC_SELECT,
      _count: {
        select: {
          assignedTasks: true,
          managedProjects: true,
          projectMemberships: true,
        },
      },
    },
  });

  if (!user) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  return user;
};

const updateUser = async (id, data, actor) => {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  if (data.email && data.email !== existing.email) {
    const emailOwner = await prisma.user.findUnique({ where: { email: data.email } });
    if (emailOwner) {
      throw new AppError('Email is already in use by another account', 409, 'EMAIL_EXISTS');
    }
  }

  // Prevent admin from deactivating themselves accidentally
  if (id === actor.id && data.isActive === false) {
    throw new AppError('You cannot deactivate your own account', 400, 'SELF_DEACTIVATION_NOT_ALLOWED');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id },
      data: {
        ...(data.fullName !== undefined ? { fullName: data.fullName } : {}),
        ...(data.email !== undefined ? { email: data.email } : {}),
        ...(data.role !== undefined ? { role: data.role } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
      select: USER_PUBLIC_SELECT,
    });

    await recordActivity({
      userId: actor.id,
      action: data.isActive === false && existing.isActive ? 'USER_DEACTIVATED' : 'USER_UPDATED',
      description:
        data.isActive === false && existing.isActive
          ? `${actor.fullName} deactivated user ${user.fullName}`
          : `${actor.fullName} updated user ${user.fullName}`,
      metadata: { targetUserId: user.id, changes: data },
      tx,
    });

    return user;
  });

  return updated;
};

const deactivateUser = async (id, actor) => {
  const existing = await prisma.user.findUnique({ where: { id } });
  if (!existing) {
    throw new AppError('User not found', 404, 'NOT_FOUND');
  }

  if (id === actor.id) {
    throw new AppError('You cannot deactivate your own account', 400, 'SELF_DEACTIVATION_NOT_ALLOWED');
  }

  const updated = await prisma.$transaction(async (tx) => {
    const user = await tx.user.update({
      where: { id },
      data: { isActive: false },
      select: USER_PUBLIC_SELECT,
    });

    await recordActivity({
      userId: actor.id,
      action: 'USER_DEACTIVATED',
      description: `${actor.fullName} deactivated user ${user.fullName}`,
      metadata: { targetUserId: user.id },
      tx,
    });

    return user;
  });

  return updated;
};

module.exports = {
  createUser,
  listUsers,
  getUserById,
  updateUser,
  deactivateUser,
  USER_PUBLIC_SELECT,
};
