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

  mqttClient.on('connect', mqttConnectCallback);
  if (mqttClient.listenerCount('connect') > 1)
    mqttClient.removeListener('connect', mqttConnectCallback)

  return mqttClient;
};