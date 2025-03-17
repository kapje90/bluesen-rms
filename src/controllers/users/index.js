const logger = require('../../../logger');

const { wrapAsyncDBController } = require('../../middleware/asyncWrapper');

const RmsUserRepository = require('../../core/repository/user');
const RmsRolesRepository = require('../../core/repository/roles');
const RmsPermissionsRepository = require('../../core/repository/permissions');
const RmsUserPermissionsRepository = require('../../core/repository/userPermissions');
const RmsRegistrationTokenRepository = require('../../core/repository/registrationToken');

const AuthService = require('../../core/service/auth');
const DownloadService = require('../../core/service/download');

const { cleanUserAgent, createMailFormat } = require('./utils');

const { sendEmail } = require('../../../config/email');

const errors = require('../../utils/response/errors');

const SUCCESS_CODES = {
  GET_USERS: 'CTR_USRS_001',
  CREATE_USER: 'CTR_USRS_002',
  DELETE_USERS: 'CTR_USRS_003',
  GET_USER: 'CTR_USRS_004',
  UPDATE_USER: 'CTR_USRS_005',
  DELETE_USER: 'CTR_USRS_006',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_USRS_001',
    'Unexpected error processing users info requests'
  ),
  NOT_FOUND_ROLE: new errors.BadRequestError(
    'ERR_CTR_USRS_002',
    'Unfound Role'
  ),
  CREATE_USER_FAILED: new errors.BadRequestError(
    'ERR_CTR_USRS_003',
    'Create a Failed User'
  ),
  FORBIDDEN_USER_ROLE: new errors.ForbiddenError(
    'ERR_CTR_USRS_004',
    'Unallowed Roles'
  ),
  UNKOWN_USER: new errors.BadRequestError(
    'ERR_CTR_USRS_005',
    'Unknown user'
  ),
  FORBIDDEN_USER: new errors.ForbiddenError(
    'ERR_CTR_USRS_006',
    'Managing Unauthorized Users'
  ),
  UPDATE_USER_FAILED: new errors.BadRequestError(
    'ERR_CTR_USRS_007',
    'Update a Failed User'
  ),
  DELETE_USER_FAILED: new errors.BadRequestError(
    'ERR_CTR_USRS_008',
    'Delete a Failed User'
  ),
  INVALID_PERMISSIONS: new errors.BadRequestError(
    'ERR_CTR_USRS_009',
    'Permissions that do not qualify for user ratings'
  ),
  NOT_FOUND_USER: new errors.BadRequestError(
    'ERR_CTR_USRS_010',
    'Parent account not found'
  ),
  ALREADY_CREATED_USER: new errors.BadRequestError(
    'ERR_CTR_USRS_011',
    'an e-mail that is already registered'
  ),
  NOT_ALLOW_USER_MANAGEMENT: new errors.BadRequestError(
    'ERR_CTR_USRS_012',
    'User management privileges are not allowed.'
  ),
};

const getUsers = wrapAsyncDBController(async (req, res) => {
  try {
    const {
      p = 1, ps = 10, n, r, org, da,
      ids, nms, ogs, ems, phs, lgs,
      mode = 'api', format = 'xlsx',
    } = req.query;

    const sort = [];
    if (ids === 'asc' || ids === 'desc') sort.push({ column: 'user_id', direction: ids });
    if (nms === 'asc' || nms === 'desc') sort.push({ column: 'name', direction: nms });
    if (ogs === 'asc' || ogs === 'desc') sort.push({ column: 'organization', direction: ogs });
    if (ems === 'asc' || ems === 'desc') sort.push({ column: 'email', direction: ems });
    if (phs === 'asc' || phs === 'desc') sort.push({ column: 'phone', direction: phs });
    if (lgs === 'asc' || lgs === 'desc') sort.push({ column: 'last_login_time', direction: lgs });

    const authService = new AuthService(req.dbConn);

    if (mode === 'download') {
      const downloadService = new DownloadService();

      const schema = {
        user_id: 'string',
        name: 'string',
        organization: 'string',
        role: 'string',
        email: 'string',
        phone: 'string',
        last_login_time: 'string'
      };

      const keyToDescription = {
        user_id: '사용자 ID',
        name: '이름',
        organization: '소속',
        role: '사용자 등급',
        email: '이메일',
        phone: '연락처',
        last_login_time: '마지막 로그인'
      };

      const dataLoader = async function* () {
        let currentPage = 1;
        const chunkSize = 1000;
        let hasMoreData = true;

        while (hasMoreData) {
          const result = await authService.findAllPaginated(
            {
              isDeleted: false,
              name: n,
              role: r,
              organization: org,
              address: da,
              ignoreRole: RmsRolesRepository.SUPER_ADMIN_IDX,
            },
            currentPage, chunkSize, sort
          );

          if (result.items && result.items.length > 0) {
            const formattedData = result.items.map(user => {
              return {
                user_id: user.user_id,
                name: user.name,
                organization: user.organization || '',
                role: RmsRolesRepository.idxToDescription[user.r_idx] || '',
                email: user.email,
                phone: user.phone || '',
                last_login_time: user.last_login_time?.toLocaleString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
                  .replace(/[\s,]/g, '')
                  .replace(/(?<=\d{4}\.\d{2}\.\d{2}\.)/, ' ') ?? '',
              };
            });

            yield formattedData;
            currentPage++;
          } else {
            hasMoreData = false;
          }
        }
      };

      switch (format.toLowerCase()) {
        case 'xlsx':
          const columnSettings = {
            'user_id': { width: 21 },
            'name': { width: 13.5, alignment: { horizontal: 'center' } },
            'organization': { width: 13.5, alignment: { horizontal: 'center' } },
            'role': { width: 11.5, alignment: { horizontal: 'center' } },
            'email': { width: 21 },
            'phone': { width: 15, alignment: { horizontal: 'center' } },
            'last_login_time': { width: 16.5, alignment: { horizontal: 'center' } }
          };

          await downloadService.downloadExcelStream({
            dataIterator: dataLoader(),
            schema,
            fileName: '사용자목록',
            sheetName: '사용자목록',
            styleCallbacks: {
              column: (columnKey, columnIndex) => {
                const setting = columnSettings[columnKey];
                if (setting) {
                  return {
                    width: setting.width,
                    alignment: setting.alignment
                  };
                }
                return null;
              }
            },
            res,
            keyToDescription
          });
          break;
        case 'csv':
          await downloadService.downloadCSVStream({
            dataIterator: dataLoader(),
            schema,
            fileName: '사용자목록',
            res,
            keyToDescription
          });
          break;
        case 'json':
          await downloadService.downloadJSONStream({
            dataIterator: dataLoader(),
            schema,
            fileName: '사용자목록',
            res,
            keyToDescription,
            pretty: true
          });
          break;
        default:
          throw ERROR_CODES.UNEXPECTED_ERROR;
      }
      return;
    }

    const result = await authService.findAllPaginated(
      {
        isDeleted: false,
        name: n,
        role: r,
        organization: org,
        address: da,
        ignoreRole: RmsRolesRepository.SUPER_ADMIN_IDX,
      },
      p, ps, sort
    );

    // 기존 코드 유지...
    for (const user of result.items) {
      try {
        user.available_session_details = JSON.parse(user.available_session_details) ?? [];
      }
      catch {
        user.available_session_details = [];
      }

      user.available_session_details.forEach(detail => {
        try {
          detail.created_info = JSON.parse(detail.created_info);
          detail.created_info = cleanUserAgent(detail.created_info);
        }
        catch {
          detail.created_info = {};
        }

        try {
          detail.updated_info = JSON.parse(detail.created_info);
          detail.updated_info = cleanUserAgent(detail.created_info);
        }
        catch {
          detail.updated_info = {};
        }
      });
    }

    return res.success(SUCCESS_CODES.GET_USERS, result);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const createUser = wrapAsyncDBController(async (req, res) => {
  try {
    const {
      name, organization, role, email, phone, permissions, parentIdx
    } = req.body;

    let r_idx = null;
    if (isNaN(role)) {
      r_idx = RmsRolesRepository.nameToIdx[role] ?? null;
    } else {
      r_idx = RmsRolesRepository.idxToDescription[role] ? role : null;
    }

    if (r_idx === null) {
      throw ERROR_CODES.NOT_FOUND_ROLE;
    }

    if (r_idx === RmsRolesRepository.SUPER_ADMIN_IDX)
      throw ERROR_CODES.FORBIDDEN_USER_ROLE;

    const authService = new AuthService(req.dbConn);
    const userRep = new RmsUserRepository(req.dbConn);
    let user = null;
    let parentUser = null;
    if (parentIdx) {
      parentUser = await userRep.findUserByIdxAndPermission(parentIdx, 'USER_MANAGEMENT');

      if (!parentUser) {
        throw ERROR_CODES.NOT_FOUND_USER;
      }

      if (permissions.length) {
        if (permissions.includes(RmsPermissionsRepository.nameToIdx['USER_MANAGEMENT'])) {
          throw ERROR_CODES.NOT_ALLOW_USER_MANAGEMENT;
        }
      }

      user = await authService.registSubUser({
        name, organization, r_idx, phone, parentIdx
      });
    } else {
      if (await userRep.findByEmail(email))
        throw ERROR_CODES.ALREADY_CREATED_USER;

      user = await authService.registUser({
        name, organization, r_idx, email, phone
      });
    }
    if (!user) throw ERROR_CODES.CREATE_USER_FAILED;

    if (permissions.length) {
      const userPermissionsRep = new RmsUserPermissionsRepository(req.dbConn);
      await userPermissionsRep.delete(user.idx);
      if (!(await userPermissionsRep.create(user.idx, user.r_idx, permissions)))
        throw ERROR_CODES.INVALID_PERMISSIONS;
    }

    try {
      const rgstTokenRep = new RmsRegistrationTokenRepository(req.dbConn);
      await rgstTokenRep.expireTokens(user.idx);
      const token = await rgstTokenRep.createToken(user.idx, user.email);
      if (token.success) {
        sendEmail(createMailFormat(user, req, token.token));
      }
    }
    catch (err) { logger.error('create fail rgstToken', err); }


    return res.status(201).success(SUCCESS_CODES.CREATE_USER, true);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const deleteUsers = wrapAsyncDBController(async (req, res) => {
  try {
    const { users } = req.body;

    const authService = new AuthService(req.dbConn);
    const userRep = new RmsUserRepository(req.dbConn);

    const availableList = [];
    const failedList = [];
    for (const user of await authService.findAllByPermissionName('USER_MANAGEMENT', users)) {
      if (user.r_idx !== RmsRolesRepository.SUPER_ADMIN_IDX && !user.has_user_management) {
        availableList.push(user.idx);
      }
      else failedList.push(user.idx);
    }

    const result = await userRep.delete(availableList);
    const response = {
      availableList,
      availableListWthdrawalSuccess: result,
      failedList,
    };

    return res.success(SUCCESS_CODES.DELETE_USERS, response);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const getUser = wrapAsyncDBController(async (req, res) => {
  try {
    let { userIdx } = req.params;
    userIdx = parseInt(userIdx);

    const userservice = new AuthService(req.dbConn);

    const user = await userservice.findUserInfoByUIdx2(userIdx);
    if (!user) throw ERROR_CODES.UNKOWN_USER;

    try {
      user.available_session_details = JSON.parse(user.available_session_details) || [];
    }
    catch {
      user.available_session_details = [];
    }

    try {
      user.permissions = JSON.parse(user.permissions) || [];
    } catch { user.permissions = []; }

    user.available_session_details.forEach(detail => {
      try {
        detail.created_info = JSON.parse(detail.created_info);
        detail.created_info = cleanUserAgent(detail.created_info);
      }
      catch {
        detail.created_info = {};
      }

      try {
        detail.updated_info = JSON.parse(detail.created_info);
        detail.updated_info = cleanUserAgent(detail.created_info);
      }
      catch {
        detail.updated_info = {};
      }
    });

    return res.success(SUCCESS_CODES.GET_USER, user);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const updateUser = wrapAsyncDBController(async (req, res) => {
  try {
    const { userIdx } = req.params;
    const targetUserIdx = parseInt(userIdx);

    const {
      name, organization, role, email, phone, permissions, parentIdx
    } = req.body;

    if (targetUserIdx === RmsRolesRepository.SUPER_ADMIN_IDX) throw ERROR_CODES.FORBIDDEN_USER;

    const user = await req.user.data;
    const userRep = new RmsUserRepository(req.dbConn);
    const targetUser = await userRep.findWithPermissionsByIdx(targetUserIdx);
    if (user.r_idx !== RmsRolesRepository.SUPER_ADMIN_IDX) {
      if (targetUser.permissions) {
        for (const permission of JSON.parse(targetUser.permissions) || []) {
          if (permission.name === 'USER_MANAGEMENT' && (await req.user.data).r_idx !== RmsRolesRepository.SUPER_ADMIN_IDX)
            throw ERROR_CODES.FORBIDDEN_USER;
        }
      }
    }

    let r_idx = null;
    if (isNaN(role)) {
      r_idx = RmsRolesRepository.nameToIdx[role] ?? null;
    } else {
      r_idx = RmsRolesRepository.idxToDescription[role] ? role : null;
    }

    if (r_idx === null) {
      throw ERROR_CODES.NOT_FOUND_ROLE;
    }

    if (r_idx === RmsRolesRepository.SUPER_ADMIN_IDX)
      throw ERROR_CODES.FORBIDDEN_USER_ROLE;

    if (!targetUser.parent_idx && targetUser.email !== email && (await userRep.findByEmail(email))) {
      throw ERROR_CODES.ALREADY_CREATED_USER;
    }

    if (targetUser.parent_idx && parentIdx && !(await userRep.findUserByIdxAndPermission(parentIdx, 'USER_MANAGEMENT'))) {
      throw ERROR_CODES.NOT_FOUND_USER;
    }

    if (targetUser.parent_idx) {
      if (permissions.includes(RmsPermissionsRepository.nameToIdx['USER_MANAGEMENT'])) {
        throw ERROR_CODES.NOT_ALLOW_USER_MANAGEMENT;
      }
    }

    let result = null;
    if (targetUser.parent_idx && parentIdx) {
      result = await userRep.updateSub(targetUserIdx, {
        name, organization, r_idx, phone, parent_idx: parentIdx
      });
    }
    else {
      result = await userRep.update(targetUserIdx, {
        name, organization, r_idx, email, phone
      });
    }

    if (!result) throw ERROR_CODES.UPDATE_USER_FAILED;

    const userPermissionsRep = new RmsUserPermissionsRepository(req.dbConn);
    await userPermissionsRep.delete(targetUser.idx);
    if (permissions.length) {
      if (!(await userPermissionsRep.create(targetUser.idx, r_idx, permissions)))
        throw ERROR_CODES.INVALID_PERMISSIONS;
    }

    return res.success(SUCCESS_CODES.UPDATE_USER, true);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const deleteUser = wrapAsyncDBController(async (req, res) => {
  try {
    let { userIdx } = req.params;
    userIdx = parseInt(userIdx);

    if (userIdx === RmsRolesRepository.SUPER_ADMIN_IDX) throw ERROR_CODES.FORBIDDEN_USER;

    const userRep = new RmsUserRepository(req.dbConn);
    const user = await userRep.findWithPermissionsByIdx(userIdx);
    if (user.permissions) {
      for (const permission of JSON.parse(user.permissions) || []) {
        if (permission.name === 'USER_MANAGEMENT' && (await req.user.data).r_idx !== RmsRolesRepository.SUPER_ADMIN_IDX)
          throw ERROR_CODES.FORBIDDEN_USER;
      }
    }

    await userRep.delete(userIdx);

    return res.success(SUCCESS_CODES.DELETE_USER, true);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

module.exports = {
  getUsers,
  createUser,
  deleteUsers,
  getUser,
  updateUser,
  deleteUser,
};