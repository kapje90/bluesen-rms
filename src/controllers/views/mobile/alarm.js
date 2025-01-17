const config = require('../../../../config');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../core/repository/alarmItems');
const RmsUserDefaultSetting = require('../../../core/repository/userDefaultSetting');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');

module.exports = wrapAsyncDBController(async (req, res) => {
  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.resetAlarmCount(req.user.id);

  const deviceService = new DeviceService(req.dbConn);
  const { srnToTypeObj, cityList } = await deviceService.getDeviceListWithUtils(req.user.id);

  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
  start.setHours(0, 0, 0, 0);

  const { alarmQuery, alarmList } = await alarmService.findAlarms(req.user.id);

  try {
    const query = alarmQuery.map(v => `keys=${v}`).join('&');
    const url = '/m/alarm' + (alarmQuery.length ? `?${query}` : '');
    if ((req.query.keys?.length ?? 0) !== alarmQuery.length) return res.redirect(url);
    if (!alarmQuery.every((e, i) => e === req.query.keys[i])) return res.redirect(url);
  } catch { }

  res.render('pages/mobile/alarm', {
    title: '경보',
    showTopHeaderLeft: false,
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'alarm',
    backUrl: '/m/main',
    alarmLevels: RmsAlarmLevelRepository.list,
    alarmLevelToData: RmsAlarmLevelRepository.levelToData,
    alarmItems: RmsAlarmItemsRepository.list,
    alarmDefaultFilter: RmsUserDefaultSetting.keyToJson.alarm,
    alarmList,
    // alarmRecogs,
    srnToTypeObj,
    cityList,
    alarmCount,
    alarmCount,
    alarmQuery,
  });
});