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
  start.setHours(0, 0, 0, 0);
  // const result = await alarmService.findMonitorsByOptions2(
  //   deviceList.map(value => value.srn),
  //   {
  //     startMonth: start,
  //     endMonth: now,
  //     ignoreEvent: true,
  //     alarmStatus: 1,
  //   }
  // );
  const alarmList = {};
  const { alarmList: result } = await alarmService.findAlarms(req.user.id);
  let recogCount = 0;
  for (const item of result) {
    if(item.recog) recogCount++;
    if(!alarmList[item.device_srn]) alarmList[item.device_srn] = []

    alarmList[item.device_srn].push(item.created_dt.toISOString())
  }


  res.render('pages/mobile/map', {
    deviceTypeList,
    deviceList,
    cityList,
    title: '지도',
    showTopHeaderLeft: false,
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'map',
    backUrl: '/m/main',
    alarmCount,
    alarmList,
    recogCount,
  });
});