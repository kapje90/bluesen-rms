process.env.SERVER_NAME = 'sync-server';

const mqtt = require('mqtt');
const deviceStore = require('./stores/deviceStore');
const timeRangeStore = require('./stores/timeRangeStore');

const config = require('../config');
const logger = require('../logger');
const dbConstInit = require('../src/dbConstInit');
const bluesen = require('../src/utils/bluesen');
const DbVersion = require('../src/core/repository/dbVersion');
const DeviceService = require('../src/core/service/device');
const AlarmService = require('../src/core/service/alarm');
const axios = require('axios');
const axiosRetry = require('axios-retry').default;

const SERVER_ID = `cache-server-${process.pid}:${process.env.pm_id}`;
const CACHE_TOPIC = `${config.onem2m.aeRn}/cache`;

const fcmHandlers = require('./fcm');

class CacheServer {
  constructor() {
    const isPM2 = process.env.pm_id !== undefined;
    logger.info(`Cache server starting... Mode: ${isPM2 ? 'PM2' : 'Development'}, SERVER_ID: ${SERVER_ID}`);

    this.client = mqtt.connect({
      clientId: SERVER_ID,
      ...config.onem2m.mqtt
    });

    this.isShuttingDown = false;
    this.notificationInterval = null;
    this.setupMqttHandlers();
    this.startNotificationInterval();
  }

  setupMqttHandlers() {
    this.client.on('connect', () => {
      logger.info('Connected to MQTT broker');
      this.client.subscribe(`${CACHE_TOPIC}/request/#`, (err) => {
        if (err) logger.error('Subscription error:', err);
        else logger.info(`Subscription success: ${CACHE_TOPIC}/request/#`);
      });

      fcmHandlers.subscribe(this.client);

      if (process.send) {
        process.send('ready');
      }
    });

    this.client.on('message', async (topic, message) => {
      if (this.isShuttingDown) {
        return;
      }

      if (!topic.startsWith(CACHE_TOPIC)) {
        await fcmHandlers.message(deviceStore, topic, message);
        return;
      }

      try {
        const request = JSON.parse(message.toString());
        const { store, method, args, clientId, requestId } = request;
        const responseTopic = `${CACHE_TOPIC}/response/${clientId}/${requestId}`;
        let result;
        try {
          switch (store) {
            case 'device':
              result = await deviceStore[method](...args);
              break;
            case 'timeRange':
              result = await timeRangeStore[method](...args);
              break;
          }

          this.client.publish(responseTopic, JSON.stringify({
            success: true,
            result
          }), { qos: 2 });
        } catch (error) {
          this.client.publish(responseTopic, JSON.stringify({
            success: false,
            error: error.message
          }), { qos: 2 });

          logger.info('error', responseTopic, error);
        }
      } catch (error) {
        logger.error('Message processing error:', error);
      }
    });
  }

  startNotificationInterval() {
    logger.info('Starting alarm notification interval...');
    this.notificationInterval = AlarmService.setIntervalNotification();
    logger.info('Alarm notification interval started successfully');
  }

  async cleanup() {
    if (this.isShuttingDown) {
      logger.info('Already shutting down, ignoring duplicate request');
      return;
    }

    this.isShuttingDown = true;
    logger.info('Cache server graceful shutdown initiated...');

    try {
      logger.info('Starting cleanup process with detailed logging');

      logger.info('Step 1/5: Clearing notification interval...');
      try {
        if (this.notificationInterval) {
          clearInterval(this.notificationInterval);
          this.notificationInterval = null;
          logger.info('Notification interval cleared successfully');
        }
      } catch (err) {
        logger.error('Error clearing notification interval:', err);
      }

      logger.info('Step 2/5: Clearing device subscriptions...');
      try {
        await DeviceService.clear();
        logger.info('Device subscriptions cleared successfully');
      } catch (err) {
        logger.error('Error clearing device subscriptions:', err);
      }

      logger.info(`Step 3/5: Closing database connections...`);
      try {
        if (config.db && config.db.promisePool) {
          await config.db.promisePool.end();
          logger.info('Database connections closed successfully');
        }
      } catch (err) {
        logger.error('Error closing database connections:', err);
      }

      logger.info('Step 4/5: Destroying stores...');
      try {
        deviceStore.destroy();
        timeRangeStore.destroy();
        logger.info('Stores destroyed successfully');
      } catch (err) {
        logger.error('Error destroying stores:', err);
      }

      logger.info('Step 5/5: Closing MQTT connection...');
      try {
        let disconnectCompleted = false;
        await Promise.race([
          new Promise((resolve, reject) => {
            if (!this.client.connected) {
              logger.info('MQTT client already disconnected');
              disconnectCompleted = true;
              return resolve();
            }

            this.client.end(false, {}, () => {
              logger.info('MQTT connection closed successfully via callback');
              disconnectCompleted = true;
              resolve();
            });

            this.client.once('end', () => {
              logger.info('MQTT connection closed successfully via event');
              disconnectCompleted = true;
              resolve();
            });
          }),
          new Promise((resolve) => setTimeout(() => {
            if (!disconnectCompleted) {
              logger.warn('MQTT connection close timed out after 5 seconds, proceeding anyway');
            }
            resolve();
          }, 5000))
        ]);
      } catch (err) {
        logger.error('Error closing MQTT connection:', err);
      }

      logger.info('All cleanup steps completed successfully');
      logger.info('*** CLEANUP COMPLETE - SAFE TO TERMINATE PROCESS ***');
    } catch (error) {
      logger.error('Unexpected error during cleanup:', error);
    }

    if (!process.env.pm_id) {
      logger.info('Non-PM2 environment detected, exiting process manually');
      setTimeout(() => process.exit(0), 1000);
    } else {
      logger.info('PM2 environment detected, allowing PM2 to terminate the process');
      if (process.send) {
        try {
          logger.info('Notifying PM2 that process is ready for termination');
          process.send('ready');
        } catch (error) {
          logger.error('Failed to send ready message to PM2:', error);
        }
      }
    }
  }
}

let server;

async function initializeServer() {
  try {
    logger.info('server axios retry setting start...');
    axiosRetry(axios);
    logger.info('server axios retry setting success');

    logger.info('bluesen device all subscribe start...');
    await DeviceService.init();
    logger.info('bluesen device all subscribe success');

    logger.info('bluesen-rms resource reset start...');
    await bluesen.ae.resetBluesenAE();
    await bluesen.ae.resetBluesenCNT();
    logger.info('bluesen-rms resource reset success');

    logger.info('bluesen alarm monitor init start...');
    await AlarmService.init();
    logger.info('bluesen alarm monitor init success');

    logger.info('-----------sync-server all init complete--------');

    server = new CacheServer();

  }
  catch (err) {
    logger.error('Server initialization error:', err);
    process.exit(1);
  }
}

function setupShutdownHandlers() {
  let shutdownInitiated = false;

  const initiateShutdown = async (source) => {
    if (shutdownInitiated) {
      logger.info(`${source} received while shutdown already in progress`);
      return;
    }

    shutdownInitiated = true;
    logger.info(`Initiating shutdown due to ${source}`);

    if (server) {
      try {
        await server.cleanup();
      } catch (err) {
        logger.error(`Error during cleanup after ${source}:`, err);
        process.exit(1);
      }
    } else {
      logger.warn(`${source} received before server initialization was complete`);
      process.exit(1);
    }
  };

  process.on('SIGTERM', () => initiateShutdown('SIGTERM signal'));
  process.on('SIGINT', () => initiateShutdown('SIGINT signal'));

  if (process.send) {
    process.on('message', (msg) => {
      if (msg === 'shutdown') {
        initiateShutdown('PM2 shutdown message');
      }
    });
  }

  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception:', err);
    initiateShutdown('uncaught exception');
  });

  process.on('unhandledRejection', (reason, promise) => {
    logger.error('Unhandled Promise rejection:', reason);
    initiateShutdown('unhandled promise rejection');
  });
}

dbConstInit()
  .then(async () => {
    if (config.dbVersion !== DbVersion.version) {
      throw new Error(`Database version mismatch: Required version ${config.dbVersion}, current version ${DbVersion.version}. Run the migration.`);
    }

    setupShutdownHandlers();
    await initializeServer();
  })
  .catch(err => {
    logger.error('Database initialization error:', err);
    process.exit(1);
  });