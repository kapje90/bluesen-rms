
const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const bluesen = require('../../../utils/bluesen');
const onem2m = require('../../../utils/onem2m/core');
const DeviceRepository = require('../../../core/repository/device');
const AlarmItemsRepository = require('../../../core/repository/alarmItems');
const AlarmLevelRepository = require('../../../core/repository/alarmLevel');
const AlarmTypeRepository = require('../../../core/repository/alarmType');

const errors = require('../../../utils/response/errors');

const SUCCESS_CODES = {

};

const ERROR_CODES = {

};

module.exports = {
  alarm: require('./alarm'),
  aodo: require('./aodo'),
  aidi: require('./aidi'),
  request: require('./request'),
  device: require('./device'),
};