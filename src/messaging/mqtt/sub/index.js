const cacheSubscribe = require('./cache');
const socketioSubscribe = require('./socket.io');
const slowDownStoreSubscribe = require('./slowDownStore');

/**
 * 
 * @param {import("mqtt").MqttClient} mqttClient 
 * @param {import("socket.io").Server} socketInstance 
 */
module.exports = (mqttClient, socketInstance) => {
  cacheSubscribe.connect(mqttClient);
  socketioSubscribe.connect(mqttClient, socketInstance)
  slowDownStoreSubscribe.connect(mqttClient);
};