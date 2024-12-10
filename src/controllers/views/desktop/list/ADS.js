const { wrapAsyncDBController } = require('../../../../middleware/asyncWrapper');
const { errors } = require('../../../../utils/response');

const RmsUserRepository = require('../../../../core/repository/user');
const RmsPermissionsRepository = require('../../../../core/repository/permissions');
const RmsRolesRepository = require('../../../../core/repository/roles');
const RmsDeviceRepository = require('../../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../../core/repository/deviceType');

module.exports = wrapAsyncDBController(async (req, res) => {
  const user = await req.user.data;

  if (!user)
    throw new errors.UnauthorizedError();

  res.render(
    'pages/desktop/list/ADS',
    {
      menuActive: 'main',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
    }
  );
});