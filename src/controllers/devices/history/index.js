const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const DeviceRepository = require('../../../core/repository/device');
const AlarmItemsRepository = require('../../../core/repository/alarmItems');
const AlarmService = require('../../../core/service/alarm');

const errors = require('../../../utils/response/errors');

const SUCCESS_CODES = {
  FIND_HISTORY: 'CTR_DVCS_ALRH_001',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_ALRH_001',
    'Unexpected error processing alarm-history requests'
  ),
  ALARM_FIND_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRH_002',
    'Failed to find device alarm history.'
  ),
};

const findHistory = wrapAsyncDBController(async (req, res) => {
  try {
    const { ds, d, m, dt, al, at, as, sm, em, p, ps } = req.query;
    const deviceRep = new DeviceRepository(req.dbConn);
    const deviceList = await deviceRep.findListWithTypeNameByUIdx(req.user.id) || [];
    const srnToTypeObj = Object.fromEntries(
      deviceList.filter(value => ds?.includes(value.srn) ?? true).map(value => [
        value.srn,
        {
          srn: value.srn,
          address: value.address,
          type: value.type_name,
          city: value.city,
        }
      ])
    );

    const response = await new AlarmService(req.dbConn).findMonitorsByOptions2(
      Object.keys(srnToTypeObj),
      {
        date: d,
        month: m,
        deviceType: dt,
        alarmLevel: al,
        alarmType: at,
        alarmStatus: as,
        startMonth: sm,
        endMonth: em,
        page: p,
        pageSize: ps,
      }
    );

    // if (response.err)
    //   throw ERROR_CODES.ALARM_FIND_FAIL;

    response.data = response.data.filter(value => srnToTypeObj[value.device_srn]).map(value => {
      const device = srnToTypeObj[value.device_srn];
      return {
        address: device.address,
        city: device.city,
        ...value,
        extra_info: value.extra_info ? JSON.parse(value.extra_info) : "",
      };
    });

    res.success(SUCCESS_CODES.FIND_HISTORY, response);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const resetAlarmCount = wrapAsyncDBController(async (req, res) => {
  try {
    const alarmService = new AlarmService(req.dbConn);
    const alarmCount = await alarmService.resetAlarmCount(req.user.id);

    res.success(SUCCESS_CODES.ALARM_COUNT, alarmCount);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

module.exports = {
  findHistory,
  resetAlarmCount
};