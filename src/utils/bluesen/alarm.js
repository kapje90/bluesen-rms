const cacheClient = require('../../messaging/mqtt/sub/cache');

exports.getData = (range, options) => cacheClient.getTimeRangeData(range, options);