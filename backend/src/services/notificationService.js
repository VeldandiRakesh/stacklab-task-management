const prisma = require('../config/prisma');
const AppError = require('../utils/AppError');
const { getPaginationParams, buildPaginationMeta } = require('../utils/pagination');

const createNotification = async ({
  userId,
  taskId = null,
  title,
  message,
  type,
  tx = null,
}) => {
  const db = tx || prisma;
  return db.notification.create({
    data: {
      userId,
      taskId,
      title,
      message,
      type,
    },
  });
};

const createNotificationIfNotExists = async ({
  userId,
  taskId,
  title,
  message,
  type,
  tx = null,
}) => {
  const db = tx || prisma;
  const existing = await db.notification.findFirst({
    where: {
      userId,
      taskId,
      type,
    },
  });

  if (existing) {
    return null;
  }

  return db.notification.create({
    data: {
      userId,
      taskId,
      title,
      message,
      type,
    },
  });
};

const listUserNotifications = async (userId, query = {}) => {
  const { page, limit, skip } = getPaginationParams(query);
  const unreadOnly = query.unreadOnly === 'true' || query.unreadOnly === true;

  const where = {
    userId,
    ...(unreadOnly ? { isRead: false } : {}),
  };

  const [items, total, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: {
        task: { select: { id: true, title: true, status: true, priority: true, deadline: true } },
      },
    }),
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
  ]);

  return {
    items,
    unreadCount,
    meta: buildPaginationMeta(total, page, limit),
  };
};

const markAsRead = async (notificationId, userId) => {
  const notification = await prisma.notification.findUnique({
    where: { id: notificationId },
  });

  if (!notification) {
    throw new AppError('Notification not found', 404, 'NOT_FOUND');
  }

  if (notification.userId !== userId) {
    throw new AppError('You do not have permission to update this notification', 403, 'FORBIDDEN');
  }

  return prisma.notification.update({
    where: { id: notificationId },
    data: { isRead: true },
  });
};

const markAllAsRead = async (userId) => {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true },
  });
  return { updatedCount: result.count };
};

module.exports = {
  createNotification,
  createNotificationIfNotExists,
  listUserNotifications,
  markAsRead,
  markAllAsRead,
};
