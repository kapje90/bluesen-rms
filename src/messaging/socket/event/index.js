const device = require('./device');
const monitoring = require('./monitoring');
const logger = require('./logger');

/**
 * 
 * @param {import("socket.io").Socket} socket 
 * @param {import("../../deviceCacheManager")} cache 
 */
const onAllEvent = (socket, cache) => {
  device.onDevice(socket, cache);
  monitoring.onMonitoring(socket);
  logger.onLoggerSocket(socket);
};

module.exports = {
  ...device,
  onAllEvent,
};