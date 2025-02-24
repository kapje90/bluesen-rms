const { v4: uuidv4 } = require('uuid');

const config = require('../../../../config');
const logger = require('../../../../logger');

const BASE_TOPIC = `${config.onem2m.aeRn}/cache`;

class CacheClient {
  constructor() {
    this.requestMap = new Map();
  }

  /**
   * 
   * @param {import('mqtt').MqttClient} client 
   */
  connect(client) {
    this.clientId = client.options.clientId;
    this.client = client;
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    this.client.subscribe(`${BASE_TOPIC}/response/${this.clientId}/#`, (err) => {
      if (err) logger.error('Subscription error:', err);
    });

    this.client.on('message', (topic, message) => {
      if (!topic.startsWith(`${BASE_TOPIC}/response`)) return;

      const requestId = topic.split('/').pop();
      const resolver = this.requestMap.get(requestId);
      if (resolver) {
        const response = JSON.parse(message.toString());
        if (response.success) {
          resolver.resolve(response.result);
        } else {
          resolver.reject(new Error(response.error));
        }
        this.requestMap.delete(requestId);
      }
    });
  }

  async request(store, method, ...args) {
    return new Promise((resolve, reject) => {
      if (!this.client.connected) {
        return reject(new Error('MQTT client not connected')); // TODO: 위험함 개선해야함
      }

      const requestId = uuidv4();
      const timeout = setTimeout(() => {
        this.requestMap.delete(requestId);
        reject(new Error('Cache request timeout')); // TODO: 위험함 개선해야함
      }, 5000);

      this.requestMap.set(requestId, {
        resolve: (result) => {
          clearTimeout(timeout);
          resolve(result);
        },
        reject: (error) => {
          clearTimeout(timeout);
          reject(error);
        }
      });

      const request = {
        clientId: this.clientId,
        requestId,
        store,
        method,
        args
      };

      this.client.publish(`${BASE_TOPIC}/request`, JSON.stringify(request), { qos: 2 });
    });
  }

  // Device store methods
  getDevice(deviceSrn, tdType) {
    return null;
    return this.request('device', 'get', deviceSrn, tdType);
  }

  setDevice(deviceSrn, tdType, data) {
    return null;
    return this.request('device', 'set', deviceSrn, tdType, data);
  }

  updateDevice(deviceSrn, tdType, data) {
    return null;
    return this.request('device', 'update', deviceSrn, tdType, data);
  }

  // TimeRange store methods
  getTimeRangeData(range, options) {
    return null;
    return this.request('timeRange', 'getData', range, options);
  }
}

module.exports = new CacheClient();