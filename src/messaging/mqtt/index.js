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
  const mqttClient = mqtt.connect({
    clientId: `client-${process.pid}:${process.env.pm_id}`,
    ...config.onem2m.mqtt
  });
  
  mqttClient.on('connect', () => {
    logger.info('MQTT broker connect successful');
    
    mqttSubscribe(mqttClient, io);
  });

  return mqttClient;
};