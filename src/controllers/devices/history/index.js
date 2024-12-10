const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const DeviceRepository = require('../../../core/repository/device');
const AlarmItemsRepository = require('../../../core/repository/alarmItems')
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
    const { ds, m, dt, al, at, as, sm, em, p, ps } = req.query;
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

    const response = await AlarmService.findMonitorsByOptions(
      req.user.id,
      Object.keys(srnToTypeObj),
      {
        month: m,
        deviceType: dt,
        alarmLevel: al,
        alarmType: at,
        alarmStatus: as,
        startMonth: sm,
        endMonth: em,
        page: p,
        pageSize: ps
      }
    );

    if (response.err)
      throw ERROR_CODES.ALARM_FIND_FAIL;

    const newData = response.alarmList.map(value => {
      const deviceSrn = value.fr[1];
      const name = value.rn;
      const device = srnToTypeObj[deviceSrn];
      const recog = response.alarmRecogs[name]?.cin?.con ?? false 
      return {
        name,
        deviceSrn,
        address: device.address,
        type: device.type,
        city: device.city,
        source: AlarmItemsRepository.nameToData[value.cin.con.alarm_item]?.type_name ?? '',
        container: value.fr.slice(2, value.fr.length - 2),
        date: onem2m.parseDateTime(value.cin.lt).toISOString(),
        data: value.cin.con,
        recog,
      };
    });

    res.success(SUCCESS_CODES.FIND_HISTORY, {
      mode: response.mode,
      month: response.month,
      start: response.start,
      usingPage: response.page && response.pageSize ? true : false,
      page: response.page,
      pageSize: response.pageSize,
      totalPages: response.totalPages,
      end: response.end,
      data: newData,
    });
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    console.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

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
    console.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  findHistory,
  resetAlarmCount
};