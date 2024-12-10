const device = require('./device');
const monitoring = require('./monitoring')

/**
 * 
 * @param {import("socket.io").Socket} socket 
 * @param {import("../../deviceCacheManager")} cache 
 */
const onAllEvent = (socket, cache) => {
  device.onDevice(socket, cache);
  monitoring.onMonitoring(socket);
};

module.exports = {
  ...device,
  onAllEvent,
};