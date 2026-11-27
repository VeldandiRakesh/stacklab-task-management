const EmbeddedPostgres = require('embedded-postgres').default || require('embedded-postgres');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

async function main() {
  const dataDir = path.resolve(__dirname, '../.pgdata');
  const pg = new EmbeddedPostgres({
    databaseDir: dataDir,
    user: 'stacklab',
    password: 'stacklab_dev_pass',
    port: parseInt(process.env.PG_PORT || '5432', 10),
    persistent: true,
    initdbFlags: ['--encoding=UTF8', '--locale=C'],
  });

  if (!fs.existsSync(path.join(dataDir, 'PG_VERSION'))) {
    await pg.initialise();
  }
  await pg.start();

  try {
    await pg.createDatabase('stacklab_db');
  } catch (err) {
    // Database may already exist on persistent restarts
  }

  const port = parseInt(process.env.PG_PORT || '5432', 10);
  const cmd = process.argv.slice(2).join(' ');
  if (cmd) {
    console.log(`Running command against PostgreSQL (port ${port}): ${cmd}`);
    try {
      execSync(cmd, {
        stdio: 'inherit',
        cwd: path.resolve(__dirname, '..'),
        env: {
          ...process.env,
          DATABASE_URL: `postgresql://stacklab:stacklab_dev_pass@localhost:${port}/stacklab_db?schema=public`,
        },
      });
    } finally {
      await pg.stop();
      process.exit(0);
    }
  } else {
    console.log(`Embedded PostgreSQL running on postgresql://stacklab:stacklab_dev_pass@localhost:${port}/stacklab_db`);
    const stop = async () => {
      await pg.stop();
      process.exit(0);
    };
    process.on('SIGINT', stop);
    process.on('SIGTERM', stop);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
