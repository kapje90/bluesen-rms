const { wrapAsyncDBController } = require('../../../../middleware/asyncWrapper');
const { errors } = require('../../../../utils/response');

const RmsUserRepository = require('../../../../core/repository/user');
const RmsPermissionsRepository = require('../../../../core/repository/permissions');
const RmsRolesRepository = require('../../../../core/repository/roles');
const RmsDeviceRepository = require('../../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../../core/repository/deviceType');

const DeviceService = require('../../../../core/service/device');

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
  

  res.render(
    'pages/desktop/list/ADS',
    {
      menuActive: 'main',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
      prevDevice,
      device,
      nextDevice,
    }
  );
});