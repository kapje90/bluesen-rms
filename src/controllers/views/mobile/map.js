const config = require('../../../../config');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsDeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');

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
  const alarmList = await bluesen.alarmMonitor.getData(
    { start, end: now },
    {
      deviceSrns: deviceList.map(value => value.srn),
      format: "object",
      query: { ignoreEvent: true, alarmStatus: 1 }
    }
  ) || [];
  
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
  });
});