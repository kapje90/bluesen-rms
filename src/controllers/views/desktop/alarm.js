const express = require('express');
const router = express.Router();

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const { minifyHtml } = require('../../../middleware/minify');
const {
  requireAccessTokenWithRefresh,
  checkAccessTokenAndRedirect,
} = require('../../../middleware/jwt');
const { errors } = require('../../../utils/response');

const RmsUserRepository = require('../../../core/repository/user');
const RmsPermissionsRepository = require('../../../core/repository/permissions');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');

module.exports = wrapAsyncDBController(async (req, res) => {
  const user = await req.user.data;

  if (!user)
    throw new errors.UnauthorizedError();

  res.render(
    'pages/desktop/alarm',
    {
      menuActive: 'alarm',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
    }
  );
});