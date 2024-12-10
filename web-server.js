const http = require('http');
const https = require('https');
const cluster = require('cluster');
const axios = require('axios');
const axiosRetry = require('axios-retry').default;

const config = require('./config');

const dbConstInit = require('./src/dbConstInit');
const bluesen = require('./src/utils/bluesen');
const DeviceService = require('./src/core/service/device');

const createServers = async () => {
  console.log('server static init start');

  axiosRetry(axios);
  console.log('server axios retry setting success');

  await dbConstInit();

  console.log('is cluster primary? :', cluster.isPrimary);
  console.log('process.env.pm_id :', process.env.pm_id);
  if (cluster.isPrimary) {
    await bluesen.ae.resetBluesenAE();
    await bluesen.ae.resetBluesenCNT();
    console.log('bluesen onem2m resource init success');
  }

  const app = require('./src/app');
  const messaging = require('./src/messaging');
  let server;
  if (config.isSecured) {
    const httpsOptions = {
      key: fs.readFileSync(config.key),
      cert: fs.readFileSync(config.cert)
    };
    server = https.createServer(httpsOptions, app);
    console.log('HTTPS server created');
  } else {
    server = http.createServer(app);
    console.log('HTTP server created');
  }
  const messagingServers = messaging(server);
  await DeviceService.init(messagingServers.io, cluster.isPrimary);
  console.log('mqtt, socketio, cache init success');

  return {
    http: server,
    ...messagingServers
  };
};

createServers()
  .then((servers) => {
    servers.http.listen(config.port, () => {
      console.log(`Environment: ${process.env.NODE_ENV}, PID: ${process.pid}`);
      console.log(`Server is running on port : ${config.port}`);
      process.send('ready');
    });
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
