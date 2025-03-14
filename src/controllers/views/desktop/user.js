const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const { errors } = require('../../../utils/response');

const AuthService = require('../../../core/service/auth');
const RmsUserRepository = require('../../../core/repository/user');
const RmsPermissionsRepository = require('../../../core/repository/permissions');
const RmsPermissionsGroupRepository = require('../../../core/repository/permissionsGroup');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsRolePermissionsRepository = require('../../../core/repository/rolePermissions');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');

module.exports = wrapAsyncDBController(async (req, res) => {
  let {
    page = 1, pageSize = 10, name, role, organization, deviceAddress,
    idSort, nmSort, ogSort, emSort, phSort, lgSort
  } = req.query;
  page = page > 0 ? parseInt(page) : 1;
  pageSize = pageSize > 0 ? parseInt(pageSize) : 10;
  role = isNaN(role) ? role : parseInt(role);

  const user = await req.user.data;
  if (!user)
    throw new errors.UnauthorizedError();

  let users = {
    items: [],
    totalCount: 0,
    totalPages: 1,
    page: page,
    pageSize: pageSize,
  };
  let higherAbleUsers = [];
  let organizations = [];
  const sort = [];
  if (idSort === 'asc' || idSort === 'desc') sort.push({ column: 'user_id', direction: idSort });
  if (nmSort === 'asc' || nmSort === 'desc') sort.push({ column: 'name', direction: nmSort });
  if (ogSort === 'asc' || ogSort === 'desc') sort.push({ column: 'organization', direction: ogSort });
  if (emSort === 'asc' || emSort === 'desc') sort.push({ column: 'email', direction: emSort });
  if (phSort === 'asc' || phSort === 'desc') sort.push({ column: 'phone', direction: phSort });
  if (lgSort === 'asc' || lgSort === 'desc') sort.push({ column: 'last_login_time', direction: lgSort });
  try {
    const authService = new AuthService(req.dbConn);
    const userRep = new RmsUserRepository(req.dbConn);
    users = await authService.findAllPaginated(
      {
        isDeleted: false,
        name,
        role,
        organization,
        address: deviceAddress,
        // ignoreRole: user.r_idx !== SUPERADMIN_ROLE_IDX ? SUPERADMIN_ROLE_IDX : undefined,
        ignoreRole: RmsRolesRepository.SUPER_ADMIN_IDX,
      },
      page, pageSize, sort
    );

    organizations = await userRep.findALLOrganization() || [];
    organizations = organizations.map(org => org.organization);

    higherAbleUsers = await userRep.findAllByPermission('USER_MANAGEMENT') || [];
  }
  catch (err) { console.error(err); }

  res.render(
    'pages/desktop/user',
    {
      menuActive: 'user',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
      userRoles: RmsRolesRepository.idxToDescription,
      permissions: RmsPermissionsRepository.list,
      permissionsByGroup: RmsPermissionsGroupRepository.permissionsByGroup.values(),
      permissionsToRole: RmsRolePermissionsRepository.pIdxToRIdxList,
      users,
      organizations,
      name,
      role,
      organization,
      deviceAddress,
      higherAbleUsers,
      sort: {
        idSort,
        nmSort,
        ogSort,
        emSort,
        phSort,
        lgSort,
      },
      SUPERADMIN_ROLE_IDX: RmsRolesRepository.SUPER_ADMIN_IDX
    }
  );
}, false);