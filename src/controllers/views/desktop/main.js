const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const { errors } = require('../../../utils/response');

const config = require('../../../../config');
const lastReceivedStore = require('../../../messaging/lastReceivedStore');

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

  // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 변경
  if (Array.isArray(deviceList)) {
    deviceList.forEach(device => {
      if (device && device.srn && device.srn.startsWith('SWF-')) {
        device.type_name = 'SWF';
      }
    });
  }

  const { area, type } = req.query;
  const checkedDeviceType = new Set();
  let checkedDeviceTypeTitle = [];
  const UCX_SERIES = ['UCX', 'P2', 'P3', 'AQUA20005X', 'AQUA20006P'];
  if (type) {
    const type2 = Array.isArray(type) ? type : [type];
    type2.forEach(t => {
      if (t === 'ADS') checkedDeviceTypeTitle.push('ADS');
      else if (t === 'SWF') checkedDeviceTypeTitle.push('음수기');
      else if (UCX_SERIES.includes(t) && !checkedDeviceTypeTitle.includes('계측기')) {
        checkedDeviceTypeTitle.push('계측기');
      }
      checkedDeviceType.add(t);
    });
  }
  else {
    checkedDeviceType.add('ADS');
    checkedDeviceType.add('SWF');
    UCX_SERIES.forEach((type => checkedDeviceType.add(type)));
    checkedDeviceTypeTitle.push('전체');
  }

  const alarmService = new AlarmService(req.dbConn);

  const alarmList = {};
  const { alarmList: result, start: startDate } = await alarmService.findAlarms(req.user.id);
  let recogCount = 0;
  for (const item of result.rows) {
    // if (item.alarm_state === 0) continue;
    if (item.recog) recogCount++;
    if (!alarmList[item.device_srn]) alarmList[item.device_srn] = [];

    alarmList[item.device_srn].push(item.created_dt.toISOString());
  }
  const lastReceivedBySrn = lastReceivedStore.getAll();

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
      startDate,
      lastReceivedBySrn: lastReceivedBySrn || {},
      KAKAO_MAP_API_KEY: config.KAKAO_MAP_API_KEY,
    }
  );
});