const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const { errors } = require('../../../utils/response');

const logger = require('../../../../logger');

const RmsUserRepository = require('../../../core/repository/user');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');

module.exports = wrapAsyncDBController(async (req, res) => {
  let {
    page = 1,
    pageSize = 10,
    deviceSrn,
    deviceType,
    targetUser,
    address,
    snSort, dtSort, ilSort, rdSort
  } = req.query;
  page = page > 0 ? parseInt(page) : 1;
  pageSize = pageSize > 0 ? parseInt(pageSize) : 10;
  deviceSrn = deviceSrn && deviceSrn.trim() ? deviceSrn.trim().slice(0, 50) : undefined;
  deviceType = deviceType && deviceType.trim() ? deviceType.trim().slice(0, 255) : undefined;
  targetUser = targetUser > 0 ? parseInt(targetUser) : undefined;
  address = address && address.trim() ? address.trim().slice(0, 255) : undefined;

  const user = await req.user.data;

  if (!user)
    throw new errors.UnauthorizedError();

  const userRep = new RmsUserRepository(req.dbConn);
  const users = await userRep.findAllDefaultInfo() || [];

  const deviceRep = new RmsDeviceRepository(req.dbConn);
  const deviceSrnList = await deviceRep.findAllDeviceSrn() || [];

  let devices = {
    items: [],
    totalCount: 0,
    totalPages: 1,
    page: 1,
    pageSize: 10,
  };
  const sort = [];
  if (snSort === 'asc' || snSort === 'desc') sort.push({ column: 'srn', direction: snSort });
  if (dtSort === 'asc' || dtSort === 'desc') sort.push({ column: 'type_description', direction: dtSort });
  if (ilSort === 'asc' || ilSort === 'desc') sort.push({ column: 'address', direction: ilSort });
  if (rdSort === 'asc' || rdSort === 'desc') sort.push({ column: 'install_dt', direction: rdSort });

  try {
    logger.info('[device controller] 검색 파라미터:', {
      deviceSrn,
      deviceType,
      targetUser,
      address,
      page,
      pageSize
    });

    devices = await deviceRep.findListWithTypeNamePaginated(
      {
        srn: deviceSrn,
        type: deviceType,
        uIdx: targetUser,
        address: address,
      },
      page, pageSize, sort
    );

    logger.info('[device controller] 검색 결과:', {
      totalCount: devices.totalCount,
      itemsCount: devices.items.length
    });
  }
  catch (err) {
    logger.error('[device controller] 검색 오류:', err);
  }
  res.render(
    'pages/desktop/device',
    {
      menuActive: 'device',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
      deviceTypes: RmsDeviceTypeRepository.list,
      deviceSrnList,
      devices,
      users,
      deviceSrn,
      targetDeviceType: deviceType,
      targetUser,
      address,
      sort: {
        snSort,
        dtSort,
        ilSort,
        rdSort,
      },
      SUPERADMIN_ROLE_IDX: RmsRolesRepository.SUPER_ADMIN_IDX,
    }
  );
}, false);