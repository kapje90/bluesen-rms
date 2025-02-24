const mqtt = require('mqtt');
const deviceStore = require('./stores/deviceStore');
const timeRangeStore = require('./stores/timeRangeStore');

const config = require('../config');
const logger = require('../logger');
const dbConstInit = require('../src/dbConstInit');
const bluesen = require('../src/utils/bluesen');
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

    this.setupMqttHandlers();
  }

  setupMqttHandlers() {
    this.client.on('connect', () => {
      logger.info('Connected to MQTT broker');
      this.client.subscribe(`${CACHE_TOPIC}/request/#`, (err) => {
        if (err) logger.error('Subscription error:', err);
        else logger.info(`Subscription success: ${CACHE_TOPIC}/request/#`)
      });

      fcmHandlers.subscribe(this.client);
    });

    this.client.on('message', async (topic, message) => {
      if (!topic.startsWith(CACHE_TOPIC)) {
        await fcmHandlers.message(deviceStore, topic, message);
        return;
      }
      // const log = `setupMqttHandlers - ${require('uuid').v4()}`;
      // console.time(log);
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

          // config.devConsoleLog('success', responseTopic);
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
      finally {
        // console.timeEnd(log);
      }
    });
  }

  async cleanup() {
    logger.info('Cache server cleaning up...');
    try {
      await Promise.all([
        deviceStore.destroy(),
        timeRangeStore.destroy()
      ]);
    } catch (error) {
      logger.error('Cleanup error:', error);
    };
    try {
      this.client.end();
    }
    catch (error) {
      logger.error('Cleanup error:', error);
    }
    logger.info('Cache server cleanup completed');
    process.exit(0);
  }
}

dbConstInit()
  .then(async () => {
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
  })
  .then(() => {
    const server = new CacheServer();
    process.on('SIGTERM', () => server.cleanup());
    process.on('SIGINT', () => server.cleanup());
  })
  .catch(err => {
    logger.error(err);
    process.exit(1);
  });