
const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');

const { v4: uuidv4 } = require('uuid');
const config = require('../../../../config');
const logger = require('../../../../logger');

class AlarmLevelClient {
  constructor() {
    this.BASE_TOPIC = `${config.onem2m.aeRn}/alarm-level/reset`;
    this.processId = uuidv4();
    this.mqtt = null;
  }

  async connect(mqttClient) {
    this.mqtt = mqttClient;
    await this.setupEventHandlers();
  }

  async setupEventHandlers() {
    // MQTT 구독 설정
    await new Promise((resolve, reject) => {
      this.mqtt.subscribe(`${this.BASE_TOPIC}/#`, (err) => {
        if (err) {
          logger.error('AlarmlevelClient subscription error:', err);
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

        RmsAlarmLevelRepository.reset();
      } catch (error) {
        logger.error('Error processing AlarmlevelClient message:', error);
      }
    });
  }

  async reset() {
    if (!this.connected) {
      console.warn('MQTT client not connected');
      return;
    }

    const message = {
      processId: this.processId,
    };

    this.mqtt.publish(
      `${this.BASE_TOPIC}`,
      JSON.stringify(message),
      { qos: config.onem2m.mqtt.qos }
    );
  }
}

module.exports = new AlarmLevelClient();