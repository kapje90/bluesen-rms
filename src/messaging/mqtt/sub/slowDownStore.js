const { v4: uuidv4 } = require('uuid');
const config = require('../../../../config');
const logger = require('../../../../logger');

class SlowDownStore {
  constructor(options = {}) {
    this.BASE_TOPIC = `${config.onem2m.aeRn}/slowdown`;
    this.processId = uuidv4();
    this.connected = false;
    this.hits = new Map();
    this.syncInterval = options.syncInterval || 5000; // DB 동기화 주기
    this.windowMs = options.windowMs || 60000; // 시간 윈도우
  }

  async connect(mqttClient) {
    this.mqtt = mqttClient;
    await this.setupEventHandlers();
    this.startPeriodicSync();
  }

  async setupEventHandlers() {
    // MQTT 구독 설정
    await new Promise((resolve, reject) => {
      this.mqtt.subscribe(`${this.BASE_TOPIC}/#`, (err) => {
        if (err) {
          logger.error('SlowDown subscription error:', err);
          reject(err);
          return;
        }
        this.connected = true;
        resolve();
      });
    });

    this.mqtt.on('message', (topic, message) => {
      if (!topic.startsWith(this.BASE_TOPIC)) return;

      try {
        const data = JSON.parse(message.toString());
        if (data.processId === this.processId) return;

        this.handleMessage(data);
      } catch (error) {
        logger.error('Error processing slowdown message:', error);
      }
    });
  }

  async increment(key) {
    const now = Date.now();
    const current = this.hits.get(key) || { hits: 0, timestamp: now };
    
    if (now - current.timestamp > this.windowMs) {
      current.hits = 0;
      current.timestamp = now;
    }

    current.hits++;
    this.hits.set(key, current);
    this._publish('increment', key, current);

    return {
      totalHits: current.hits,
      resetTime: current.timestamp + this.windowMs
    };
  }

  async decrement(key) {
    const current = this.hits.get(key);
    if (current) {
      current.hits = Math.max(0, current.hits - 1);
      this.hits.set(key, current);
      this._publish('decrement', key, current);
    }
    return current ? current.hits : 0;
  }

  async resetKey(key) {
    this.hits.delete(key);
    this._publish('reset', key);
  }

  async resetAll() {
    this.hits.clear();
    this._publish('resetAll');
  }

  async cleanup() {
    const now = Date.now();
    for (const [key, data] of this.hits.entries()) {
      if (now - data.timestamp > this.windowMs) {
        await this.resetKey(key);
      }
    }
  }

  // handleMessage도 수정 필요
  handleMessage(data) {
    const { key, hits, timestamp, type } = data;

    switch (type) {
      case 'increment':
      case 'decrement':
        this.hits.set(key, { hits, timestamp });
        break;
      case 'reset':
        this.hits.delete(key);
        break;
      case 'resetAll':
        this.hits.clear();
        break;
    }
  }

  _publish(type, key, data = null) {
    if (!this.connected) {
      console.warn('MQTT client not connected');
      return;
    }

    const message = {
      processId: this.processId,
      type,
      key,
      ...data,
      timestamp: Date.now()
    };

    this.mqtt.publish(
      `${this.BASE_TOPIC}/${type}`,
      JSON.stringify(message),
      { qos: 1 }
    );
  }

  startPeriodicSync() {
    setInterval(() => {
      const now = Date.now();
      
      // 만료된 항목 정리
      for (const [key, data] of this.hits.entries()) {
        if (now - data.timestamp > this.windowMs) {
          this.resetKey(key);
        }
      }
    }, this.syncInterval);
  }
}

module.exports = new SlowDownStore({
  windowMs: 60000, // 1분
  syncInterval: 5000 // 5초마다 동기화
});