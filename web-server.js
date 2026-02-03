process.env.SERVER_NAME = 'web-server';

const fs = require('fs');
const http = require('http');
const https = require('https');
const cluster = require('cluster');
const axios = require('axios');
const axiosRetry = require('axios-retry').default;

const config = require('./config');
const logger = require('./logger');

const dbConstInit = require('./src/dbConstInit');
const DbVersion = require('./src/core/repository/dbVersion');
const DeviceService = require('./src/core/service/device');

const createServers = async () => {
  logger.info('server static init start');

  axiosRetry(axios);
  logger.info('server axios retry setting success');

  await dbConstInit();

  if (config.dbVersion !== DbVersion.version) {
    throw new Error(`Database version mismatch: Required version ${config.dbVersion}, current version ${DbVersion.version}. Run the migration.`);
  }

  logger.info('is cluster primary? :', cluster.isPrimary);
  logger.info('process.env.pm_id :', process.env.pm_id);

  const app = require('./src/app');
  const messaging = require('./src/messaging');
  let server;
  if (config.isSecured) {
    const httpsOptions = {
      key: fs.readFileSync(config.key),
      cert: fs.readFileSync(config.cert)
    };
    server = https.createServer(httpsOptions, app);
    logger.info('HTTPS server created');
  } else {
    server = http.createServer(app);
    logger.info('HTTP server created');
  }
  const messagingServers = messaging(server);
  await DeviceService.bind(messagingServers.io);
  logger.info('mqtt, socketio, cache init success');

  return {
    http: server,
    ...messagingServers
  };
};

const processCleanup = async () => {
  logger.info(`Closing database connections by PID-${process.pid}...`);
  if (config.db && config.db.promisePool) {
    config.db.promisePool.end()
      .then(
        () => {
          logger.info(`Database connections closed by PID-${process.pid}.`);
        }
      )
      .catch(
        (err) => {
          logger.error(`Error closing database connections by PID-${process.pid}:`, err);

        }
      );
  }
};

process.on('SIGINT', async () => {
  await processCleanup();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  await processCleanup();
  process.exit(0);
});

process.on('uncaughtException', async (err) => {
  console.error('[web-server] uncaughtException:', err?.message ?? err);
  await processCleanup();
  process.exit(1);
});

process.on('unhandledRejection', async (reason, promise) => {
  console.error('[web-server] unhandledRejection:', reason);
  await processCleanup();
  process.exit(1);
});

createServers()
  .then((servers) => {
    servers.http.listen(config.port, () => {
      logger.info(`Environment: ${process.env.NODE_ENV}, PID: ${process.pid}`);
      logger.info(`Server is running on port : ${config.port}`);
      process.send('ready');
    });
  })
  .catch(async (err) => {
    console.error('[web-server] startup error:', err?.message ?? err);
    logger.error(err);
    await processCleanup();
    process.exit(1);
  });
