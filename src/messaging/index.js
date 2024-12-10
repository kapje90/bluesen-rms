const socket = require('./socket');
const mqtt = require('./mqtt');
const deviceCache = require('./deviceCacheManager');

/**
 * 
 * @param {import("http").Server} server
 */
module.exports = (server) => {
  const io = socket(server, deviceCache);
  const mqttClient = mqtt(io);
  return {
    io,
    mqtt: mqttClient,
  };
};