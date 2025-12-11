const mqtt = require('mqtt');
const config = require('../../../config');
const logger = require('../../../logger');

const mqttSubscribe = require('./sub');

/**
 * 
 * @param {import("socket.io").Server} io 
 * @returns 
 */
module.exports = (io) => {
  const instanceId = process.env.NODE_APP_INSTANCE || process.env.PM2_INSTANCE_ID || Date.now();
  const clientId = `client-${process.pid}-${instanceId}`;
  const mqttClient = mqtt.connect({
    clientId,
    ...config.onem2m.mqtt
  });

  const mqttConnectCallback = () => {
    logger.info('MQTT broker connect successful');

    mqttSubscribe(mqttClient, io);
  }

  if (mqttClient.listenerCount('connect') === 1)
    mqttClient.on('connect', mqttConnectCallback);

  mqttClient.on('error', (err) => {
    logger.error(`MQTT Error: ${err.message}`, err);
  });

  return mqttClient;
};