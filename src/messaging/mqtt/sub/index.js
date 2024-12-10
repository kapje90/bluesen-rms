const cacheSubscribe = require('./cache');
const socketioSubscribe = require('./socket.io');

/**
 * 
 * @param {import("mqtt").MqttClient} mqttClient 
 * @param {import("socket.io").Server} socketInstance 
 */
module.exports = (mqttClient, socketInstance) => {
  cacheSubscribe.connect(mqttClient);
  socketioSubscribe.connect(mqttClient, socketInstance)
};