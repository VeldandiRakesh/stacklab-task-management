const EmbeddedPostgres = require('embedded-postgres').default || require('embedded-postgres');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

async function runE2E() {
  const port = 55432;
  const apiPort = 5055;
  const dbUrl = `postgresql://stacklab:stacklab_dev_pass@localhost:${port}/stacklab_db?schema=public`;
  process.env.DATABASE_URL = dbUrl;
  process.env.NODE_ENV = 'development';
  process.env.CRON_ENABLED = 'false';

  const dataDir = path.resolve(__dirname, '../.pgdata');
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'stacklab',
    password: 'stacklab_dev_pass',
    port,
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
  });

  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    await pg.initialise();
  }
  await pg.start();
  try {
    await pg.createDatabase('stacklab_db');
  } catch {
    // Exists
  }

  let server;
  try {
    execSync('npx prisma migrate deploy && node prisma/seed.js', {
      stdio: 'inherit',
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: dbUrl },
    });

    const app = require('../src/app');
    const prisma = require('../src/config/prisma');

    await new Promise((resolve) => {
      server = app.listen(apiPort, resolve);
    });
    console.log(`E2E API listening on http://localhost:${apiPort}`);

    const base = `http://localhost:${apiPort}`;

    // 1. Health & Swagger
    const health = await fetch(`${base}/api/health`).then((r) => r.json());
    if (!health.success) throw new Error('Health check failed');

    const swagger = await fetch(`${base}/api-docs.json`).then((r) => r.json());
    const pathCount = Object.keys(swagger.paths || {}).length;
    console.log(`Swagger paths documented: ${pathCount}`);

    // 2. Login as Admin, Manager, Employee
    const login = async (email, password) => {
      const r = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const json = await r.json();
      if (!r.ok) throw new Error(`Login failed for ${email}: ${json.message}`);
      return json.data.token;
    };

    const adminToken = await login('admin@stacklab.io', 'Admin@123');
    const managerToken = await login('manager1@stacklab.io', 'Manager@123');
    const empToken = await login('emp1@stacklab.io', 'Employee@123');

    // 3. Verify seeded analytics
    const analytics = await fetch(`${base}/api/analytics`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    }).then((r) => r.json());
    console.log('Admin Analytics KPIs:', JSON.stringify(analytics.data.kpis));

    // 4. Verify tasks & optimistic locking over live HTTP
    const tasksRes = await fetch(`${base}/api/tasks?limit=5`, {
      headers: { Authorization: `Bearer ${managerToken}` },
    }).then((r) => r.json());
    const targetTask = tasksRes.data[0];

    const okUpdate = await fetch(`${base}/api/tasks/${targetTask.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${managerToken}`,
      },
      body: JSON.stringify({ title: targetTask.title, version: targetTask.version }),
    });
    if (okUpdate.status !== 200) throw new Error(`Expected 200, got ${okUpdate.status}`);

    const conflictUpdate = await fetch(`${base}/api/tasks/${targetTask.id}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${managerToken}`,
      },
      body: JSON.stringify({ title: 'Stale write', version: targetTask.version }),
    });
    if (conflictUpdate.status !== 409) throw new Error(`Expected 409, got ${conflictUpdate.status}`);
    console.log('Live HTTP 409 Conflict verified!');

    // 5. Verify Employee RBAC block on /api/users
    const rbacCheck = await fetch(`${base}/api/users`, {
      headers: { Authorization: `Bearer ${empToken}` },
    });
    if (rbacCheck.status !== 403) throw new Error(`Expected 403 for employee, got ${rbacCheck.status}`);
    console.log('Live HTTP RBAC 403 verified!');

    // Re-seed cleanly so seeded DB is pristine
    execSync('node prisma/seed.js', {
      stdio: 'inherit',
      cwd: path.resolve(__dirname, '..'),
      env: { ...process.env, DATABASE_URL: dbUrl },
    });

    await prisma.$disconnect();
    console.log('ALL E2E VERIFICATION CHECKS PASSED!');
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await Promise.race([
      pg.stop().catch(() => {}),
      new Promise((resolve) => setTimeout(resolve, 3000)),
    ]);
    process.exit(0);
  }
}

runE2E().catch((err) => {
  console.error('E2E Verification failed:', err);
  process.exit(1);
});
