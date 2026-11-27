const cron = require('node-cron');
const prisma = require('../config/prisma');
const env = require('../config/env');
const { createNotificationIfNotExists } = require('../services/notificationService');
const { recordActivity } = require('../services/activityLogService');

/**
 * Checks overdue and deadline-approaching tasks using UTC timestamps.
 * Completed tasks are strictly excluded so they are never flagged as overdue.
 */
const runDeadlineCheckJob = async (nowUtc = new Date()) => {
  const approachingWindowMs = env.deadlineApproachingHours * 60 * 60 * 1000;
  const approachingCutoffUtc = new Date(nowUtc.getTime() + approachingWindowMs);

  // 1. Identify overdue tasks (deadline < nowUtc AND status != COMPLETED)
  const overdueTasks = await prisma.task.findMany({
    where: {
      status: { not: 'COMPLETED' },
      deadline: { not: null, lt: nowUtc },
    },
    include: {
      project: { select: { id: true, name: true, managerId: true } },
      assignee: { select: { id: true, fullName: true } },
    },
  });

  let overdueNotificationsCreated = 0;

  for (const task of overdueTasks) {
    const recipients = new Set([task.assigneeId, task.project?.managerId].filter(Boolean));
    let createdForTask = false;

    for (const userId of recipients) {
      const notif = await createNotificationIfNotExists({
        userId,
        taskId: task.id,
        title: 'Task Overdue',
        message: `Task "${task.title}" in project "${task.project?.name || 'Unknown'}" is past its deadline.`,
        type: 'TASK_OVERDUE',
      });
      if (notif) {
        overdueNotificationsCreated += 1;
        createdForTask = true;
      }
    }

    if (createdForTask) {
      await recordActivity({
        userId: null,
        taskId: task.id,
        projectId: task.projectId,
        action: 'TASK_OVERDUE_DETECTED',
        description: `Automated check detected overdue task "${task.title}"`,
        metadata: { deadline: task.deadline, checkedAtUtc: nowUtc.toISOString() },
      });
    }
  }

  // 2. Identify tasks approaching deadline (nowUtc <= deadline <= approachingCutoffUtc AND status != COMPLETED)
  const approachingTasks = await prisma.task.findMany({
    where: {
      status: { not: 'COMPLETED' },
      deadline: {
        not: null,
        gte: nowUtc,
        lte: approachingCutoffUtc,
      },
    },
    include: {
      project: { select: { id: true, name: true, managerId: true } },
      assignee: { select: { id: true, fullName: true } },
    },
  });

  let approachingNotificationsCreated = 0;

  for (const task of approachingTasks) {
    if (!task.assigneeId) continue;

    const notif = await createNotificationIfNotExists({
      userId: task.assigneeId,
      taskId: task.id,
      title: 'Task Deadline Approaching',
      message: `Task "${task.title}" is due within ${env.deadlineApproachingHours} hours.`,
      type: 'DEADLINE_APPROACHING',
    });

    if (notif) {
      approachingNotificationsCreated += 1;
      await recordActivity({
        userId: null,
        taskId: task.id,
        projectId: task.projectId,
        action: 'TASK_DEADLINE_APPROACHING',
        description: `Automated reminder sent for approaching deadline on "${task.title}"`,
        metadata: { deadline: task.deadline, checkedAtUtc: nowUtc.toISOString() },
      });
    }
  }

  return {
    checkedAtUtc: nowUtc.toISOString(),
    overdueCount: overdueTasks.length,
    approachingCount: approachingTasks.length,
    overdueNotificationsCreated,
    approachingNotificationsCreated,
  };
};

let scheduledTask = null;

const startCronJobs = () => {
  if (!env.cronEnabled || env.nodeEnv === 'test') {
    return null;
  }

  // Run every 5 minutes in UTC
  scheduledTask = cron.schedule(
    '*/5 * * * *',
    async () => {
      try {
        await runDeadlineCheckJob(new Date());
      } catch (err) {
        console.error('[Cron Error] Deadline check job failed:', err);
      }
    },
    { timezone: 'UTC' }
  );

  // Run initial check shortly after startup
  setTimeout(() => {
    runDeadlineCheckJob(new Date()).catch((err) => {
      console.error('[Cron Startup Error]', err);
    });
  }, 5000);

  return scheduledTask;
};

const stopCronJobs = () => {
  if (scheduledTask) {
    scheduledTask.stop();
    scheduledTask = null;
  }
};

module.exports = {
  runDeadlineCheckJob,
  startCronJobs,
  stopCronJobs,
};
