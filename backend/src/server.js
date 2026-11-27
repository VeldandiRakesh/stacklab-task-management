const app = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const { startCronJobs, stopCronJobs } = require('./jobs/taskDeadlineJob');

let server;

const startServer = async () => {
  try {
    await prisma.$connect();
    server = app.listen(env.port, () => {
      console.log(`Stacklab API server running on port ${env.port} (${env.nodeEnv})`);
      console.log(`Swagger docs available at http://localhost:${env.port}/api-docs`);
    });
    startCronJobs();
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

const shutdown = async () => {
  stopCronJobs();
  if (server) {
    server.close(async () => {
      await prisma.$disconnect();
      process.exit(0);
    });
  } else {
    await prisma.$disconnect();
    process.exit(0);
  }
};

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startServer();
