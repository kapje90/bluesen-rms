const mqtt = require('mqtt');
const deviceStore = require('./stores/deviceStore');
const timeRangeStore = require('./stores/timeRangeStore');

const config = require('../config');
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
    console.log(`Cache server starting... Mode: ${isPM2 ? 'PM2' : 'Development'}, SERVER_ID: ${SERVER_ID}`);

    this.client = mqtt.connect({
      clientId: SERVER_ID,
      ...config.onem2m.mqtt
    });

    this.setupMqttHandlers();
  }

  setupMqttHandlers() {
    this.client.on('connect', () => {
      console.log('Connected to MQTT broker');
      this.client.subscribe(`${CACHE_TOPIC}/request/#`, (err) => {
        if (err) console.error('Subscription error:', err);
        else console.log(`Subscription success: ${CACHE_TOPIC}/request/#`)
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

          console.log('error', responseTopic, error);
        }
      } catch (error) {
        console.error('Message processing error:', error);
      }
      finally {
        // console.timeEnd(log);
      }
    });
  }

  async cleanup() {
    console.log('Cache server cleaning up...');
    try {
      await Promise.all([
        deviceStore.destroy(),
        timeRangeStore.destroy()
      ]);
    } catch (error) {
      console.error('Cleanup error:', error);
    };
    try {
      this.client.end();
    }
    catch (error) {
      console.error('Cleanup error:', error);
    }
    console.log('Cache server cleanup completed');
    process.exit(0);
  }
}

dbConstInit()
  .then(async () => {
    console.log('server axios retry setting start...');
    axiosRetry(axios);
    console.log('server axios retry setting success');

    console.log('bluesen device all subscribe start...');
    await DeviceService.init();
    console.log('bluesen device all subscribe success');

    console.log('bluesen-rms resource reset start...');
    await bluesen.ae.resetBluesenAE();
    await bluesen.ae.resetBluesenCNT();
    console.log('bluesen-rms resource reset success');
    
    console.log('bluesen alarm monitor init start...');
    await AlarmService.init();
    console.log('bluesen alarm monitor init success');

    console.log('-----------sync-server all init complete--------');
  })
  .then(() => {
    const server = new CacheServer();
    process.on('SIGTERM', () => server.cleanup());
    process.on('SIGINT', () => server.cleanup());
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });