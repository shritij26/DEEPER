const http = require('http');
const createApp = require('./app');
const env = require('./config/env');
const prisma = require('./config/prisma');
const { initSocketServer } = require('./sockets');
const { clearAllTimers } = require('./services/multiplayerService');

const app = createApp();
const server = http.createServer(app);
initSocketServer(server);

const start = async () => {
  try {
    await prisma.$connect();
    server.listen(env.port, () => {
      console.log(`DEEPER backend listening on http://localhost:${env.port}`);
      console.log(`Allowed CORS origins: ${env.corsOrigins.join(', ')}`);
    });
  } catch (err) {
    console.error('Failed to start DEEPER backend:', err);
    process.exit(1);
  }
};

const shutdown = async () => {
  console.log('Shutting down DEEPER backend...');
  clearAllTimers();
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);

if (require.main === module) {
  start();
}

module.exports = { app, server };

