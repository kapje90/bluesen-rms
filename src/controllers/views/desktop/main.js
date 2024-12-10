const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const { errors } = require('../../../utils/response');

const RmsUserRepository = require('../../../core/repository/user');
const RmsPermissionsRepository = require('../../../core/repository/permissions');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');
const DeviceService = require('../../../core/service/device');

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
    }
  );
});