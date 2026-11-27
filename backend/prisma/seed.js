const bcrypt = require('bcryptjs');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function seed() {
  console.log('Seeding Stacklab database...');

  // Clean existing records in reverse dependency order for deterministic re-seeding
  await prisma.activityLog.deleteMany();
  await prisma.notification.deleteMany();
  await prisma.task.deleteMany();
  await prisma.projectMember.deleteMany();
  await prisma.project.deleteMany();
  await prisma.user.deleteMany();

  const adminPassword = await bcrypt.hash('Admin@123', 10);
  const managerPassword = await bcrypt.hash('Manager@123', 10);
  const employeePassword = await bcrypt.hash('Employee@123', 10);

  // 1 Admin
  const admin = await prisma.user.create({
    data: {
      fullName: 'Aarav Mehta',
      email: 'admin@stacklab.io',
      password: adminPassword,
      role: 'ADMIN',
      isActive: true,
    },
  });

  // 2 Managers
  const manager1 = await prisma.user.create({
    data: {
      fullName: 'Priya Nair',
      email: 'manager1@stacklab.io',
      password: managerPassword,
      role: 'MANAGER',
      isActive: true,
    },
  });

  const manager2 = await prisma.user.create({
    data: {
      fullName: 'Daniel Brooks',
      email: 'manager2@stacklab.io',
      password: managerPassword,
      role: 'MANAGER',
      isActive: true,
    },
  });

  // 5 Employees
  const emp1 = await prisma.user.create({
    data: {
      fullName: 'Rohan Sharma',
      email: 'emp1@stacklab.io',
      password: employeePassword,
      role: 'EMPLOYEE',
      isActive: true,
    },
  });
  const emp2 = await prisma.user.create({
    data: {
      fullName: 'Sneha Kulkarni',
      email: 'emp2@stacklab.io',
      password: employeePassword,
      role: 'EMPLOYEE',
      isActive: true,
    },
  });
  const emp3 = await prisma.user.create({
    data: {
      fullName: 'Marcus Vance',
      email: 'emp3@stacklab.io',
      password: employeePassword,
      role: 'EMPLOYEE',
      isActive: true,
    },
  });
  const emp4 = await prisma.user.create({
    data: {
      fullName: 'Elena Rostova',
      email: 'emp4@stacklab.io',
      password: employeePassword,
      role: 'EMPLOYEE',
      isActive: true,
    },
  });
  const emp5 = await prisma.user.create({
    data: {
      fullName: 'Liam OConnor',
      email: 'emp5@stacklab.io',
      password: employeePassword,
      role: 'EMPLOYEE',
      isActive: true,
    },
  });

  const now = new Date();
  const daysFromNow = (days) => new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
  const hoursFromNow = (hours) => new Date(now.getTime() + hours * 60 * 60 * 1000);

  // 3 Projects
  const project1 = await prisma.project.create({
    data: {
      name: 'Cloud Platform Migration',
      description:
        'Migrate core microservices, PostgreSQL clusters, and CI/CD pipelines to containerized cloud infrastructure.',
      status: 'ACTIVE',
      startDate: daysFromNow(-30),
      endDate: daysFromNow(45),
      managerId: manager1.id,
      members: {
        create: [
          { userId: manager1.id },
          { userId: emp1.id },
          { userId: emp2.id },
          { userId: emp3.id },
        ],
      },
    },
  });

  const project2 = await prisma.project.create({
    data: {
      name: 'Enterprise Analytics Portal',
      description:
        'Build real-time executive reporting dashboards, role-scoped KPI pipelines, and automated alerts.',
      status: 'ACTIVE',
      startDate: daysFromNow(-20),
      endDate: daysFromNow(30),
      managerId: manager1.id,
      members: {
        create: [
          { userId: manager1.id },
          { userId: emp2.id },
          { userId: emp4.id },
          { userId: emp5.id },
        ],
      },
    },
  });

  const project3 = await prisma.project.create({
    data: {
      name: 'Zero-Trust Identity Upgrade',
      description:
        'Implement JWT hardening, automated session audits, RBAC policy enforcement, and API rate limiting.',
      status: 'PLANNING',
      startDate: daysFromNow(-7),
      endDate: daysFromNow(60),
      managerId: manager2.id,
      members: {
        create: [
          { userId: manager2.id },
          { userId: emp1.id },
          { userId: emp3.id },
          { userId: emp5.id },
        ],
      },
    },
  });

  // 16 Realistic Tasks across the 3 projects
  const tasksData = [
    {
      title: 'Provision PostgreSQL Primary & Read Replica',
      description: 'Configure high-availability PostgreSQL cluster with automated backups and connection pooling.',
      projectId: project1.id,
      assigneeId: emp1.id,
      createdById: manager1.id,
      deadline: daysFromNow(-5),
      priority: 'CRITICAL',
      status: 'COMPLETED',
      completedAt: daysFromNow(-6),
    },
    {
      title: 'Containerize Backend Express API',
      description: 'Write multi-stage Dockerfile and healthcheck endpoints for production deployment.',
      projectId: project1.id,
      assigneeId: emp2.id,
      createdById: manager1.id,
      deadline: daysFromNow(-2), // Overdue
      priority: 'HIGH',
      status: 'IN_PROGRESS',
    },
    {
      title: 'Configure Automated Ingress TLS',
      description: 'Set up TLS termination and HSTS security headers across staging environments.',
      projectId: project1.id,
      assigneeId: emp3.id,
      createdById: manager1.id,
      deadline: hoursFromNow(12), // Approaching deadline
      priority: 'HIGH',
      status: 'REVIEW',
    },
    {
      title: 'Benchmark Query Latency Under 1k Users',
      description: 'Run load tests and optimize Prisma indexes on task and activity tables.',
      projectId: project1.id,
      assigneeId: emp1.id,
      createdById: manager1.id,
      deadline: daysFromNow(7),
      priority: 'MEDIUM',
      status: 'TODO',
    },
    {
      title: 'Implement Optimistic Locking Conflict Handler',
      description: 'Ensure Task.version increments atomically and HTTP 409 returns structured diff metadata.',
      projectId: project1.id,
      assigneeId: emp2.id,
      createdById: manager1.id,
      deadline: daysFromNow(-10),
      priority: 'CRITICAL',
      status: 'COMPLETED',
      completedAt: daysFromNow(-11),
    },
    {
      title: 'Draft Disaster Recovery Runbook',
      description: 'Document RTO/RPO procedures and point-in-time recovery validation steps.',
      projectId: project1.id,
      assigneeId: emp3.id,
      createdById: manager1.id,
      deadline: daysFromNow(14),
      priority: 'LOW',
      status: 'TODO',
    },
    {
      title: 'Build KPI Aggregation Endpoints',
      description: 'Implement Prisma groupBy and count aggregations for executive analytics.',
      projectId: project2.id,
      assigneeId: emp4.id,
      createdById: manager1.id,
      deadline: daysFromNow(-3),
      priority: 'HIGH',
      status: 'COMPLETED',
      completedAt: daysFromNow(-4),
    },
    {
      title: 'Design Responsive Recharts Dashboard',
      description: 'Create status distribution, priority breakdown, and employee performance charts.',
      projectId: project2.id,
      assigneeId: emp2.id,
      createdById: manager1.id,
      deadline: hoursFromNow(16), // Approaching
      priority: 'HIGH',
      status: 'IN_PROGRESS',
    },
    {
      title: 'Add Date Range Filtering on Reports',
      description: 'Support UTC startDate and endDate query filters across all analytics charts.',
      projectId: project2.id,
      assigneeId: emp5.id,
      createdById: manager1.id,
      deadline: daysFromNow(-1), // Overdue
      priority: 'MEDIUM',
      status: 'REVIEW',
    },
    {
      title: 'Implement Kanban Board Drag & Status Transition',
      description: 'Build 4-column Kanban board with optimistic concurrency version tracking.',
      projectId: project2.id,
      assigneeId: emp4.id,
      createdById: manager1.id,
      deadline: daysFromNow(5),
      priority: 'CRITICAL',
      status: 'IN_PROGRESS',
    },
    {
      title: 'Export CSV Summary for Managers',
      description: 'Add project task completion export for weekly stakeholder reviews.',
      projectId: project2.id,
      assigneeId: emp5.id,
      createdById: manager1.id,
      deadline: daysFromNow(10),
      priority: 'LOW',
      status: 'TODO',
    },
    {
      title: 'Audit RBAC Middleware Across All Routes',
      description: 'Verify strict backend enforcement for ADMIN, MANAGER, and EMPLOYEE roles.',
      projectId: project3.id,
      assigneeId: emp1.id,
      createdById: manager2.id,
      deadline: daysFromNow(-4),
      priority: 'CRITICAL',
      status: 'COMPLETED',
      completedAt: daysFromNow(-5),
    },
    {
      title: 'Configure Auth Rate Limiting & Helmet',
      description: 'Harden /api/auth/login and /api/auth/register against brute-force attempts.',
      projectId: project3.id,
      assigneeId: emp3.id,
      createdById: manager2.id,
      deadline: daysFromNow(-2), // Overdue
      priority: 'HIGH',
      status: 'TODO',
    },
    {
      title: 'Implement Immutable Activity Audit Trail',
      description: 'Log all user lifecycle, project archival, and task mutation events automatically.',
      projectId: project3.id,
      assigneeId: emp5.id,
      createdById: manager2.id,
      deadline: daysFromNow(4),
      priority: 'HIGH',
      status: 'REVIEW',
    },
    {
      title: 'Add Password Complexity & Rotation Validation',
      description: 'Enforce Zod password rules on registration, user creation, and password change.',
      projectId: project3.id,
      assigneeId: emp1.id,
      createdById: manager2.id,
      deadline: daysFromNow(-8),
      priority: 'MEDIUM',
      status: 'COMPLETED',
      completedAt: daysFromNow(-9),
    },
    {
      title: 'Publish OpenAPI 3.0 Swagger Specification',
      description: 'Document every REST endpoint, schema, and HTTP status code at /api-docs.',
      projectId: project3.id,
      assigneeId: emp3.id,
      createdById: manager2.id,
      deadline: daysFromNow(9),
      priority: 'MEDIUM',
      status: 'IN_PROGRESS',
    },
  ];

  const createdTasks = [];
  for (const t of tasksData) {
    const task = await prisma.task.create({ data: t });
    createdTasks.push(task);
  }

  // Notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: emp1.id,
        taskId: createdTasks[3].id,
        title: 'New Task Assigned',
        message: `You have been assigned to "${createdTasks[3].title}".`,
        type: 'TASK_ASSIGNED',
        isRead: false,
      },
      {
        userId: emp2.id,
        taskId: createdTasks[1].id,
        title: 'Task Overdue',
        message: `Task "${createdTasks[1].title}" is past its deadline.`,
        type: 'TASK_OVERDUE',
        isRead: false,
      },
      {
        userId: emp3.id,
        taskId: createdTasks[2].id,
        title: 'Task Deadline Approaching',
        message: `Task "${createdTasks[2].title}" is due within 24 hours.`,
        type: 'DEADLINE_APPROACHING',
        isRead: false,
      },
      {
        userId: manager1.id,
        taskId: createdTasks[0].id,
        title: 'Task Completed',
        message: `Rohan Sharma marked "${createdTasks[0].title}" as COMPLETED.`,
        type: 'TASK_COMPLETED',
        isRead: true,
      },
      {
        userId: emp4.id,
        taskId: createdTasks[9].id,
        title: 'New Task Assigned',
        message: `You have been assigned to "${createdTasks[9].title}".`,
        type: 'TASK_ASSIGNED',
        isRead: false,
      },
      {
        userId: emp5.id,
        taskId: createdTasks[8].id,
        title: 'Task Overdue',
        message: `Task "${createdTasks[8].title}" is past its deadline.`,
        type: 'TASK_OVERDUE',
        isRead: false,
      },
    ],
  });

  // Activity Logs
  await prisma.activityLog.createMany({
    data: [
      {
        userId: admin.id,
        action: 'SYSTEM_SEEDED',
        description: 'System initialized with seed users, projects, and tasks',
      },
      {
        userId: manager1.id,
        projectId: project1.id,
        action: 'PROJECT_CREATED',
        description: `${manager1.fullName} created project "${project1.name}"`,
      },
      {
        userId: manager1.id,
        projectId: project2.id,
        action: 'PROJECT_CREATED',
        description: `${manager1.fullName} created project "${project2.name}"`,
      },
      {
        userId: manager2.id,
        projectId: project3.id,
        action: 'PROJECT_CREATED',
        description: `${manager2.fullName} created project "${project3.name}"`,
      },
      {
        userId: emp1.id,
        projectId: project1.id,
        taskId: createdTasks[0].id,
        action: 'TASK_COMPLETED',
        description: `${emp1.fullName} completed task "${createdTasks[0].title}"`,
      },
      {
        userId: emp2.id,
        projectId: project1.id,
        taskId: createdTasks[4].id,
        action: 'TASK_COMPLETED',
        description: `${emp2.fullName} completed task "${createdTasks[4].title}"`,
      },
      {
        userId: emp4.id,
        projectId: project2.id,
        taskId: createdTasks[6].id,
        action: 'TASK_COMPLETED',
        description: `${emp4.fullName} completed task "${createdTasks[6].title}"`,
      },
      {
        userId: manager2.id,
        projectId: project3.id,
        taskId: createdTasks[12].id,
        action: 'TASK_ASSIGNED',
        description: `${manager2.fullName} assigned "${createdTasks[12].title}" to ${emp3.fullName}`,
      },
    ],
  });

  console.log('Seed completed: 8 users (1 Admin, 2 Managers, 5 Employees), 3 projects, 16 tasks.');
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
