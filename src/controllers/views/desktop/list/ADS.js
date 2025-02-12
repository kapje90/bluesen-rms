const { wrapAsyncDBController } = require('../../../../middleware/asyncWrapper');
const { errors } = require('../../../../utils/response');

const RmsUserRepository = require('../../../../core/repository/user');
const RmsPermissionsRepository = require('../../../../core/repository/permissions');
const RmsRolesRepository = require('../../../../core/repository/roles');
const RmsAlarmLevelRepository = require('../../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../../core/repository/alarmItems');
const RmsAlarmTypeRepository = require('../../../../core/repository/alarmType');
const RmsDeviceRepository = require('../../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../../core/repository/deviceType');

const DeviceService = require('../../../../core/service/device');
const AlarmService = require('../../../../core/service/alarm');

const onem2m = require('../../../../utils/onem2m');

const SUPERADMIN_ROLE_IDX = RmsRolesRepository.nameToIdx['SUPER_ADMIN'] ?? 1;

module.exports = wrapAsyncDBController(async (req, res) => {
  const { deviceSrn } = req.params;
  const trimedDeviceSrn = deviceSrn.trim();
  const user = await req.user.data;
  if (!user)
    throw new errors.UnauthorizedError();

  const deviceService = new DeviceService(req.dbConn);
  const { deviceList } = await deviceService.getDeviceListWithUtils(req.user.id);
  const found = deviceList.findIndex(device => device.srn === trimedDeviceSrn);
  if (found === -1) throw new errors.NotFoundError();

  const prevDevice = deviceList[found - 1];
  const device = deviceList[found];
  const nextDevice = deviceList[found + 1];

  let items = [];
  if (req.user.userPermissions.includes(RmsPermissionsRepository.nameToIdx['ALARM_SETTINGS'])) {
    const settings = await AlarmService.findSettings(deviceSrn);
    items = await onem2m.getDataByTempGroup(req.user.id, settings);
  }
  res.render(
    'pages/desktop/list/ADS',
    {
      menuActive: 'main',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
      alarmItems: RmsAlarmItemsRepository.list,
      alarmItemToData: RmsAlarmItemsRepository.nameToData,
      alarmLevel: RmsAlarmLevelRepository.list,
      alarmType: RmsAlarmTypeRepository.list,
      alarmTypeToData: RmsAlarmTypeRepository.nameToData,
      alarmSettingList: items.err ? [] : items,
      permissionToIdx: RmsPermissionsRepository.nameToIdx,
      userPermissions: req.user.userPermissions,
      isSuperAdmin: SUPERADMIN_ROLE_IDX === user.r_idx,
      prevDevice,
      device,
      nextDevice,
    }
  );
});