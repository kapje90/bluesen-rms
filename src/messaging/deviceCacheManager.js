const cacheClient = require('./mqtt/sub/cache');

exports.get = (deviceSrn, tdType) => cacheClient.getDevice(deviceSrn, tdType);
exports.set = (deviceSrn, tdType, data) => cacheClient.setDevice(deviceSrn, tdType, data);
exports.update = (deviceSrn, tdType, data) => cacheClient.updateDevice(deviceSrn, tdType, data);