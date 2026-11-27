process.env.NODE_ENV = 'test';
process.env.CRON_ENABLED = 'false';

const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../app');
const prisma = require('../config/prisma');
const { runDeadlineCheckJob } = require('../jobs/taskDeadlineJob');

describe('Stacklab Full-Stack API Integration Tests', () => {
  let adminToken;
  let managerToken;
  let employee1Token;
  let employee2Token;

  let adminUser;
  let managerUser;
  let employee1;
  let employee2;
  let projectId;
  let taskId;

  beforeAll(async () => {
    await prisma.$connect();

    // Clean database cleanly before test suite
    await prisma.activityLog.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.task.deleteMany();
    await prisma.projectMember.deleteMany();
    await prisma.project.deleteMany();
    await prisma.user.deleteMany();

    const adminPass = await bcrypt.hash('Admin@123', 10);
    const mgrPass = await bcrypt.hash('Manager@123', 10);

    adminUser = await prisma.user.create({
      data: {
        fullName: 'Test Admin',
        email: 'admin.test@stacklab.io',
        password: adminPass,
        role: 'ADMIN',
        isActive: true,
      },
    });

    managerUser = await prisma.user.create({
      data: {
        fullName: 'Test Manager',
        email: 'manager.test@stacklab.io',
        password: mgrPass,
        role: 'MANAGER',
        isActive: true,
      },
    });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  describe('1. Authentication, Validation & JWT Revocation', () => {
    test('registers new employees via /api/auth/register and rejects weak password', async () => {
      const badRes = await request(app).post('/api/auth/register').send({
        fullName: 'Weak',
        email: 'weak@stacklab.io',
        password: 'short',
      });
      expect(badRes.status).toBe(400);
      expect(badRes.body.code).toBe('VALIDATION_ERROR');

      const res1 = await request(app).post('/api/auth/register').send({
        fullName: 'Employee One',
        email: 'emp1.test@stacklab.io',
        password: 'Employee@123',
      });
      expect(res1.status).toBe(201);
      expect(res1.body.data.user.role).toBe('EMPLOYEE');
      employee1 = res1.body.data.user;
      employee1Token = res1.body.data.token;

      const res2 = await request(app).post('/api/auth/register').send({
        fullName: 'Employee Two',
        email: 'emp2.test@stacklab.io',
        password: 'Employee@123',
      });
      expect(res2.status).toBe(201);
      employee2 = res2.body.data.user;
      employee2Token = res2.body.data.token;
    });

    test('logs in admin and manager and rejects invalid credentials', async () => {
      const badLogin = await request(app).post('/api/auth/login').send({
        email: 'admin.test@stacklab.io',
        password: 'WrongPassword1',
      });
      expect(badLogin.status).toBe(401);

      const adminRes = await request(app).post('/api/auth/login').send({
        email: 'admin.test@stacklab.io',
        password: 'Admin@123',
      });
      expect(adminRes.status).toBe(200);
      adminToken = adminRes.body.data.token;

      const mgrRes = await request(app).post('/api/auth/login').send({
        email: 'manager.test@stacklab.io',
        password: 'Manager@123',
      });
      expect(mgrRes.status).toBe(200);
      managerToken = mgrRes.body.data.token;
    });

    test('rejects unauthenticated requests and revoked tokens after logout', async () => {
      const unauth = await request(app).get('/api/auth/me');
      expect(unauth.status).toBe(401);

      // Register temp user, logout, then reuse token
      const tempReg = await request(app).post('/api/auth/register').send({
        fullName: 'Temp User',
        email: 'temp.logout@stacklab.io',
        password: 'Password@123',
      });
      const tempToken = tempReg.body.data.token;

      const logoutRes = await request(app)
        .post('/api/auth/logout')
        .set('Authorization', `Bearer ${tempToken}`);
      expect(logoutRes.status).toBe(200);

      const reuseRes = await request(app)
        .get('/api/auth/me')
        .set('Authorization', `Bearer ${tempToken}`);
      expect(reuseRes.status).toBe(401);
      expect(reuseRes.body.code).toBe('TOKEN_REVOKED');
    });
  });

  describe('2. RBAC & User Management CRUD', () => {
    let createdUserId;

    test('blocks EMPLOYEE and MANAGER from admin /api/users endpoints', async () => {
      const empRes = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${employee1Token}`);
      expect(empRes.status).toBe(403);

      const mgrRes = await request(app)
        .get('/api/users')
        .set('Authorization', `Bearer ${managerToken}`);
      expect(mgrRes.status).toBe(403);
    });

    test('allows ADMIN to create, list, filter, update, and deactivate users', async () => {
      const createRes = await request(app)
        .post('/api/users')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          fullName: 'Created Employee',
          email: 'created.emp@stacklab.io',
          password: 'Password@123',
          role: 'EMPLOYEE',
        });
      expect(createRes.status).toBe(201);
      createdUserId = createRes.body.data.id;

      const listRes = await request(app)
        .get('/api/users?role=EMPLOYEE&search=Created')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(listRes.status).toBe(200);
      expect(listRes.body.data.length).toBe(1);

      const updateRes = await request(app)
        .patch(`/api/users/${createdUserId}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ fullName: 'Updated Employee Name' });
      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.fullName).toBe('Updated Employee Name');

      const deactivateRes = await request(app)
        .patch(`/api/users/${createdUserId}/deactivate`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(deactivateRes.status).toBe(200);
      expect(deactivateRes.body.data.isActive).toBe(false);

      // Deactivated user cannot login
      const loginBlocked = await request(app).post('/api/auth/login').send({
        email: 'created.emp@stacklab.io',
        password: 'Password@123',
      });
      expect(loginBlocked.status).toBe(403);
    });
  });

  describe('3. Project CRUD, Members & Statistics', () => {
    test('blocks EMPLOYEE from creating projects', async () => {
      const res = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${employee1Token}`)
        .send({ name: 'Unauthorized Project' });
      expect(res.status).toBe(403);
    });

    test('allows MANAGER to create project, add/remove members, and view stats', async () => {
      const createRes = await request(app)
        .post('/api/projects')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          name: 'Core API Modernization',
          description: 'Upgrade services and optimize PostgreSQL queries',
          status: 'ACTIVE',
          memberIds: [employee1.id],
        });
      expect(createRes.status).toBe(201);
      projectId = createRes.body.data.id;

      const addMemberRes = await request(app)
        .post(`/api/projects/${projectId}/members`)
        .set('Authorization', `Bearer ${managerToken}`)
        .send({ userId: employee2.id });
      expect(addMemberRes.status).toBe(201);

      const detailsRes = await request(app)
        .get(`/api/projects/${projectId}`)
        .set('Authorization', `Bearer ${employee1Token}`);
      expect(detailsRes.status).toBe(200);
      expect(detailsRes.body.data.members.length).toBeGreaterThanOrEqual(2);
      expect(detailsRes.body.data.stats.totalTasks).toBe(0);

      // Remove employee2 then re-add
      const removeRes = await request(app)
        .delete(`/api/projects/${projectId}/members/${employee2.id}`)
        .set('Authorization', `Bearer ${managerToken}`);
      expect(removeRes.status).toBe(200);
    });
  });

  describe('4. Task CRUD, RBAC & Optimistic Locking (HTTP 409)', () => {
    test('creates task, assigns to employee1, and creates notification', async () => {
      const futureDeadline = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
      const res = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          title: 'Implement Optimistic Locking Tests',
          description: 'Verify concurrent updates return HTTP 409',
          projectId,
          assigneeId: employee1.id,
          priority: 'HIGH',
          status: 'TODO',
          deadline: futureDeadline,
        });
      expect(res.status).toBe(201);
      expect(res.body.data.version).toBe(1);
      taskId = res.body.data.id;

      // Notification created for employee1
      const notifRes = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${employee1Token}`);
      expect(notifRes.status).toBe(200);
      expect(notifRes.body.data.unreadCount).toBeGreaterThanOrEqual(1);
    });

    test('prevents unauthorized employee2 from accessing or updating employee1 task', async () => {
      const viewRes = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${employee2Token}`);
      expect(viewRes.status).toBe(403);

      const updateRes = await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${employee2Token}`)
        .send({ status: 'IN_PROGRESS', version: 1 });
      expect(updateRes.status).toBe(403);
    });

    test('prevents employee1 from modifying non-status fields like priority', async () => {
      const res = await request(app)
        .patch(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${employee1Token}`)
        .send({ priority: 'LOW', version: 1 });
      expect(res.status).toBe(403);
    });

    test('enforces optimistic locking on concurrent updates (returns 409 Conflict)', async () => {
      // Simulate two users reading version 1 simultaneously and sending concurrent updates
      const [reqA, reqB] = await Promise.all([
        request(app)
          .patch(`/api/tasks/${taskId}`)
          .set('Authorization', `Bearer ${managerToken}`)
          .send({ title: 'Updated by Manager A', version: 1 }),
        request(app)
          .patch(`/api/tasks/${taskId}/status`)
          .set('Authorization', `Bearer ${employee1Token}`)
          .send({ status: 'IN_PROGRESS', version: 1 }),
      ]);

      const statuses = [reqA.status, reqB.status].sort((a, b) => a - b);
      expect(statuses).toEqual([200, 409]);

      const conflictResponse = reqA.status === 409 ? reqA : reqB;
      expect(conflictResponse.body.code).toBe('OPTIMISTIC_LOCK_CONFLICT');
      expect(conflictResponse.body.details.currentVersion).toBe(2);

      // Sequential stale version check also returns 409
      const staleRes = await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${employee1Token}`)
        .send({ status: 'REVIEW', version: 1 });
      expect(staleRes.status).toBe(409);
    });

    test('completes task with latest version, sets completedAt, and notifies manager', async () => {
      const getRes = await request(app)
        .get(`/api/tasks/${taskId}`)
        .set('Authorization', `Bearer ${employee1Token}`);
      const latestVersion = getRes.body.data.version;

      const completeRes = await request(app)
        .patch(`/api/tasks/${taskId}/status`)
        .set('Authorization', `Bearer ${employee1Token}`)
        .send({ status: 'COMPLETED', version: latestVersion });
      expect(completeRes.status).toBe(200);
      expect(completeRes.body.data.status).toBe('COMPLETED');
      expect(completeRes.body.data.completedAt).not.toBeNull();
      expect(completeRes.body.data.isOverdue).toBe(false);
    });
  });

  describe('5. Automated Workflows (Overdue & Approaching Deadlines), Notifications & Analytics', () => {
    let overdueTaskId;
    let approachingTaskId;

    test('detects overdue and approaching tasks without duplicates and excludes completed tasks', async () => {
      const pastUtc = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
      const approachingUtc = new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString();

      const overdueRes = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          title: 'Overdue Security Audit',
          projectId,
          assigneeId: employee1.id,
          priority: 'CRITICAL',
          status: 'IN_PROGRESS',
          deadline: pastUtc,
        });
      overdueTaskId = overdueRes.body.data.id;
      expect(overdueRes.body.data.isOverdue).toBe(true);

      const approachingRes = await request(app)
        .post('/api/tasks')
        .set('Authorization', `Bearer ${managerToken}`)
        .send({
          title: 'Approaching Release Notes',
          projectId,
          assigneeId: employee2.id,
          priority: 'MEDIUM',
          status: 'TODO',
          deadline: approachingUtc,
        });
      approachingTaskId = approachingRes.body.data.id;

      // Run cron job first time
      const run1 = await runDeadlineCheckJob(new Date());
      expect(run1.overdueCount).toBe(1);
      expect(run1.approachingCount).toBe(1);
      expect(run1.overdueNotificationsCreated).toBeGreaterThanOrEqual(1);
      expect(run1.approachingNotificationsCreated).toBe(1);

      // Run cron job second time — must prevent duplicate notifications
      const run2 = await runDeadlineCheckJob(new Date());
      expect(run2.overdueNotificationsCreated).toBe(0);
      expect(run2.approachingNotificationsCreated).toBe(0);
    });

    test('marks individual and all notifications as read', async () => {
      const listRes = await request(app)
        .get('/api/notifications')
        .set('Authorization', `Bearer ${employee1Token}`);
      expect(listRes.status).toBe(200);
      const firstNotif = listRes.body.data.items[0];
      expect(firstNotif).toBeDefined();

      const readOne = await request(app)
        .patch(`/api/notifications/${firstNotif.id}/read`)
        .set('Authorization', `Bearer ${employee1Token}`);
      expect(readOne.status).toBe(200);
      expect(readOne.body.data.isRead).toBe(true);

      const readAll = await request(app)
        .patch('/api/notifications/read-all')
        .set('Authorization', `Bearer ${employee1Token}`);
      expect(readAll.status).toBe(200);

      const afterRes = await request(app)
        .get('/api/notifications?unreadOnly=true')
        .set('Authorization', `Bearer ${employee1Token}`);
      expect(afterRes.body.data.unreadCount).toBe(0);
    });

    test('returns accurate PostgreSQL-aggregated analytics and activity logs', async () => {
      const analyticsRes = await request(app)
        .get('/api/analytics')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(analyticsRes.status).toBe(200);
      const { kpis, tasksByStatus, tasksByPriority, projectProgress } = analyticsRes.body.data;

      expect(kpis.totalTasks).toBe(3);
      expect(kpis.completedTasks).toBe(1);
      expect(kpis.overdueTasks).toBe(1);
      expect(kpis.pendingTasks).toBe(2);
      expect(Array.isArray(tasksByStatus)).toBe(true);
      expect(Array.isArray(tasksByPriority)).toBe(true);
      expect(projectProgress.length).toBeGreaterThanOrEqual(1);

      const activityRes = await request(app)
        .get('/api/activity')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(activityRes.status).toBe(200);
      expect(activityRes.body.data.length).toBeGreaterThan(0);
    });
  });
});
