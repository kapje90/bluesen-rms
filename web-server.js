process.env.SERVER_NAME = 'web-server';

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

  if(config.dbVersion !== DbVersion.version) {
    throw new Error(`Database version mismatch: Required version ${config.dbVersion}, current version ${DbVersion.version}. Run the migration.`)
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

createServers()
  .then((servers) => {
    servers.http.listen(config.port, () => {
      logger.info(`Environment: ${process.env.NODE_ENV}, PID: ${process.pid}`);
      logger.info(`Server is running on port : ${config.port}`);
      process.send('ready');
    });
  })
  .catch((err) => {
    logger.error(err);
    process.exit(1);
  });
