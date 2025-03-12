const logger = require('../../../logger');

const { wrapAsyncDBController, wrapAsyncController } = require('../../middleware/asyncWrapper');

const AlarmSoundRepository = require('../../core/repository/alarmSound');
const AlarmColorRepository = require('../../core/repository/alarmColor');
const AlarmLevelRepository = require('../../core/repository/alarmLevel');
const alarmLevelClient = require('../../messaging/mqtt/sub/alarmLevel');

const errors = require('../../utils/response/errors');

const SUCCESS_CODES = {
  LEVEL_INFO: 'CTR_STTN_ARLV_001',
  UPDATE_LEVEL: 'CTR_STTN_ARLV_002',
  RESET_LEVEL: 'CTR_STTN_ARLV_003',
  SOUND_INFO: 'CTR_STTN_ARLV_004',
  COLOR_INFO: 'CTR_STTN_ARLV_005',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_STTN_ARLV_001',
    'Unexpected error during operation related to alarm level settings'
  ),
};

const levelInfo = wrapAsyncDBController(async (req, res, next) => {
  try {
    return res.success(SUCCESS_CODES.LEVEL_INFO, AlarmLevelRepository.levelToData);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const updateLevel = wrapAsyncDBController(async (req, res, next) => {
  try {
    const alarmLevelRep = new AlarmLevelRepository(req.dbConn);
    await alarmLevelRep.updateAlarmLevels(req.body);
    await alarmLevelClient.reset();

    return res.success(SUCCESS_CODES.UPDATE_LEVEL);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const resetLevel = wrapAsyncDBController(async (req, res, next) => {
  try {
    const defaultData = {
      1: { color: '#6CC901'},
      2: { color: '#039D68'},
      3: { color: '#0394C2'},
      4: { color: '#0343C2'},
      5: { color: '#F23BFF'},
      6: { color: '#C100E6'},
      7: { color: '#C500A3'},
      8: { color: '#E80150'},
      9: { color: '#BB0101'},
    }
    const alarmLevelRep = new AlarmLevelRepository(req.dbConn);
    await alarmLevelRep.updateAlarmLevels(defaultData);
    await alarmLevelClient.reset();

    return res.success(SUCCESS_CODES.RESET_LEVEL);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const soundInfo = wrapAsyncController(async (req, res, next) => {
  try {
    return res.success(SUCCESS_CODES.SOUND_INFO, AlarmSoundRepository.list);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const colorInfo = wrapAsyncController(async (req, res, next) => {
  try {
    return res.success(SUCCESS_CODES.COLOR_INFO, AlarmColorRepository.list);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  levelInfo,
  updateLevel,
  resetLevel,
  soundInfo,
  colorInfo,
};