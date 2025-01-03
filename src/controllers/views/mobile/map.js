const config = require('../../../../config');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsDeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');
const FilterSettingRepository = require('../../../core/repository/filterSetting');

const bluesen = require('../../../utils/bluesen');

module.exports = wrapAsyncDBController(async (req, res) => {
  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);

  const deviceRep = new RmsDeviceRepository(req.dbConn);
  const deviceTypeList = ['ADS']; // TODO: DB에서 들고와야함
  const deviceList = await deviceRep.findListWithTypeNameByUIdx(req.user.id) || [];
  const cityList = deviceList.reduce((unique, item) => unique.includes(item.city) ? unique : [...unique, item.city], []);

  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
  const result = await alarmService.findMonitorsByOptions2(
    deviceList.map(value => value.srn),
    {
      startMonth: start,
      endMonth: now,
      ignoreEvent: true,
      alarmStatus: 1,
    }
  );
  const alarmList = {};
  let recogCount = 0;
  for (const item of result.data) {
    if(item.recog) recogCount++;
    if(!alarmList[item.device_srn]) alarmList[item.device_srn] = []

    alarmList[item.device_srn].push(item.created_dt.toISOString())
  }
  
  const filterSettingRep = new FilterSettingRepository(req.dbConn);
  const alarmQuery = await filterSettingRep.findJsonByPrimaryKey(req.user.founder, 'mobile', '/m/alarm');

  res.render('pages/mobile/map', {
    deviceTypeList,
    deviceList,
    cityList,
    title: '지도',
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'map',
    backUrl: '/m/main',
    alarmCount,
    alarmList,
    recogCount,
    alarmQuery,
  });
});