const config = require('../../../../config')

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../core/repository/alarmItems');
const RmsALarmDataTypeRepository = require('../../../core/repository/alarmDataType');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');
const FilterSettingRepository = require('../../../core/repository/filterSetting');

module.exports = wrapAsyncDBController(async (req, res) => {
  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.resetAlarmCount(req.user.id);

  const deviceService = new DeviceService(req.dbConn);
  const { srnToTypeObj, cityList } = await deviceService.getDeviceListWithUtils(req.user.id);

  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
  const alarmHistory = await new AlarmService(req.dbConn).findMonitorsByOptions2(
    Object.keys(srnToTypeObj),
    {
      startMonth: start,
      endMonth: now,
      ignoreEvent: true,
    }
  );

  const alarmList = alarmHistory.data;
  // const alarmRecogs = alarmHistory.alarmRecogs;
  
  const filterSettingRep = new FilterSettingRepository(req.dbConn);
  const alarmQuery = await filterSettingRep.findJsonByPrimaryKey(req.user.founder, 'mobile', '/m/alarm');

  res.render('pages/mobile/alarm', {
    title: '경보',
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'alarm',
    backUrl: '/m/main',
    alarmLevels: RmsAlarmLevelRepository.list,
    alarmLevelToData: RmsAlarmLevelRepository.levelToData,
    alarmItems: RmsAlarmItemsRepository.list,
    alarmList,
    // alarmRecogs,
    srnToTypeObj,
    cityList,
    alarmCount,
    alarmCount,
    alarmQuery,
  });
});