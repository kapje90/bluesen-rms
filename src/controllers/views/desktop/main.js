const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const { errors } = require('../../../utils/response');

const config = require('../../../../config')

const RmsUserRepository = require('../../../core/repository/user');
const RmsPermissionsRepository = require('../../../core/repository/permissions');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');
const DeviceService = require('../../../core/service/device');
const AlarmService = require('../../../core/service/alarm');

module.exports = wrapAsyncDBController(async (req, res) => {
  const user = await req.user.data;

  if (!user)
    throw new errors.UnauthorizedError();

  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(req.user.id);

  const { area, type } = req.query;
  const checkedDeviceType = new Set();
  let checkedDeviceTypeTitle = [];
  if (type) {
    const type2 = Array.isArray(type) ? type : [type];
    type2.forEach(t => {
      if (t === 'ADS') checkedDeviceTypeTitle.push('ADS');
      else if (t === 'DISPENSER') checkedDeviceTypeTitle.push('음수기');
      else if (t === 'AQUA2000-5X') checkedDeviceTypeTitle.push('계측기');
      checkedDeviceType.add(t);
    });
  }
  else {
    checkedDeviceType.add('ADS');
    checkedDeviceType.add('DISPENSER');
    checkedDeviceType.add('AQUA2000-5X');
    checkedDeviceTypeTitle.push('전체');
  }

  const alarmService = new AlarmService(req.dbConn);
  const now = new Date();
  const start = new Date(now);
  start.setDate(now.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
  start.setHours(0, 0, 0, 0);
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

  res.render(
    'pages/desktop/main',
    {
      menuActive: 'main',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
      deviceList, cityList,
      checkedDeviceType,
      area: area ?? '전체',
      checkedDeviceTypeTitle: checkedDeviceTypeTitle.join(', ') || '없음',
      alarmList,
      recogCount,
    }
  );
});