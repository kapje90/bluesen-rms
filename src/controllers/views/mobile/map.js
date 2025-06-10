const config = require('../../../../config');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsDeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');

const bluesen = require('../../../utils/bluesen');

module.exports = wrapAsyncDBController(async (req, res) => {
  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);

  const deviceTypeList = ['ADS']; // TODO: DB에서 들고와야함
  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(req.user.id);

  const alarmList = {};
  const { alarmList: result, start: startDate } = await alarmService.findAlarms(req.user.id);
  let recogCount = 0;
  for (const item of result.rows) {
    // if (item.alarm_state === 0) continue;
    if (item.recog) recogCount++;
    if (!alarmList[item.device_srn]) alarmList[item.device_srn] = [];

    alarmList[item.device_srn].push(item.created_dt.toISOString());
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
    startDate,
    KAKAO_MAP_API_KEY: config.KAKAO_MAP_API_KEY,
  });
}, false);