

const multer = require('multer');
const ExcelJS = require('exceljs');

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
  CREATE_USERS_BY_FILE: 'CTR_USRS_007',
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
  INVALID_FILE_FORMAT: new errors.BadRequestError(
    'ERR_CTR_USRS_013',
    'Invalid file format. Only XLSX and CSV are supported'
  ),
  MISSING_REQUIRED_FIELDS: new errors.BadRequestError(
    'ERR_CTR_USRS_014',
    'Required field missing for user registration'
  ),
  INVALID_EMAIL_FORMAT: new errors.BadRequestError(
    'ERR_CTR_USRS_015',
    'Invalid email format'
  ),
  PARENT_EMAIL_NOT_FOUND: new errors.BadRequestError(
    'ERR_CTR_USRS_016',
    'The top-based email cannot be found'
  ),
  INVALID_FILE: new errors.BadRequestError(
    'ERR_CTR_USRS_017',
    'File upload failed or file was not provided'
  ),
  NO_VALID_USER_DATA_FOUND: new errors.BadRequestError(
    'ERR_CTR_USRS_018',
    'Unable to find valid user data from files'
  ),
  MISSING_REQUIRED_HEADERS: (headers) =>
    new errors.BadRequestError(
      'ERR_CTR_USRS_019',
      `The essential header is missing: ${headers.join(', ')}`
    ),
  PARENT_ACCOUNT_NO_PERMISSION: new errors.BadRequestError(
    'ERR_CTR_USRS_020',
    'The parent account does not have user management privileges'
  ),
  INVALID_PHONE_FORMAT: new errors.BadRequestError(
    'ERR_CTR_USRS_021',
    'Invalid phone number format.01X-XXXX-XXXX format.'
  ),
};

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv'
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(ERROR_CODES.INVALID_FILE_FORMAT, false);
    }
  }
}).single('file');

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
        name: '사용자명',
        organization: '기관명',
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
              role: isNaN(r) ? undefined : parseInt(r),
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
        role: isNaN(r) ? undefined : parseInt(r),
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

const extractCellValue = (cell) => {
  const cellValue = cell.value;

  // null, undefined 등 체크
  if (cellValue == null) return '';

  // 하이퍼링크 또는 리치텍스트 객체인 경우
  if (typeof cellValue === 'object') {
    // 하이퍼링크 객체인 경우 (text 속성이 있는지 확인)
    if (cellValue.text !== undefined) {
      return cellValue.text.trim();
    }

    // RichText 객체인 경우 (richText 배열이 있는지 확인)
    if (Array.isArray(cellValue.richText)) {
      return cellValue.richText.map(rt => rt.text).join('').trim();
    }

    // 그 외 객체는 JSON 문자열로 변환
    return JSON.stringify(cellValue);
  }

  // 일반 값은 문자열로 변환
  return String(cellValue).trim();
};

const parseExcelFile = async (buffer) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw ERROR_CODES.INVALID_FILE_FORMAT;
  }

  // 헤더 행 추출 (첫 번째 행)
  const headers = [];
  worksheet.getRow(1).eachCell((cell) => {
    headers.push(cell.value);
  });

  const fieldMap = {
    '사용자명': 'name',
    '기관명': 'organization',
    '이메일': 'email',
    '연락처': 'phone',
    '사용자 등급': 'role',
    '하위계정 여부': 'is_sub_account',
    '상위계정 이메일': 'parent_email'
  };

  const requiredHeaders = ['사용자명', '기관명', '연락처', '사용자 등급'];
  const missingHeaders = requiredHeaders.filter(header => !headers.includes(header));

  if (missingHeaders.length > 0) {
    throw ERROR_CODES.MISSING_REQUIRED_HEADERS(missingHeaders);
  }

  // 데이터 행 추출 (두 번째 행부터)
  const users = [];
  const headerIndices = {};

  // 헤더 인덱스 매핑
  headers.forEach((header, index) => {
    headerIndices[header] = index + 1; // ExcelJS는 1부터 시작
  });

  // 데이터 행 처리
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);

    // 빈 행 건너뛰기
    if (row.cellCount === 0 || !row.getCell(headerIndices['사용자명']).value) {
      continue;
    }

    const user = {};
    Object.entries(headerIndices).forEach(([header, colIndex]) => {
      if (fieldMap[header]) {
        const cell = row.getCell(colIndex);
        user[fieldMap[header]] = extractCellValue(cell);
      }
    });

    // 하위계정 여부 변환 (예/아니오, Y/N 등을 불리언으로)
    if (user.is_sub_account) {
      const subAccountValue = user.is_sub_account.toLowerCase();
      user.is_sub_account = ['y', 'yes', '예', '네', 'true', '1'].includes(subAccountValue);
    } else {
      user.is_sub_account = false;
    }

    users.push(user);
  }

  return users;
};

const processUserRegistration = async (users, req) => {
  const results = {
    success: [],
    failed: []
  };

  const userRep = new RmsUserRepository(req.dbConn);
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const phoneRegex = /^01[0-9]-\d{4}-\d{4}$/;
  const rgstTokenRep = new RmsRegistrationTokenRepository(req.dbConn);

  // 이메일별 사용자 조회를 위한 캐시
  const emailCache = new Map();

  // 사용자 등급 매핑
  const roleMap = {
    '관리자': RmsRolesRepository.ADMIN_IDX,
    '사용자': RmsRolesRepository.USER_IDX,
    'admin': RmsRolesRepository.ADMIN_IDX,
    'user': RmsRolesRepository.USER_IDX
  };

  // 기존 이메일 캐싱 (중복 체크용)
  const existingUsers = await userRep.findAllDefaultInfo();
  const existingEmails = new Set();

  existingUsers.forEach(user => {
    if (!user.parent_idx) { // 상위 계정만 캐싱
      existingEmails.add(user.email.toLowerCase());
      emailCache.set(user.email.toLowerCase(), user);
    }
  });

  // 사용자 데이터 검증 및 분류
  const normalUsers = [];
  const subUsers = [];
  const validations = [];

  for (let i = 0; i < users.length; i++) {
    const user = users[i];

    try {
      // 필수 필드 검증
      const requiredFields = ['name', 'organization', 'role'];
      if (user.is_sub_account)
        requiredFields.push('parent_email');
      else
        requiredFields.push('email');

      for (const field of requiredFields) {
        if (!user[field] || user[field].trim() === '') {
          throw ERROR_CODES.MISSING_REQUIRED_FIELDS;
        }
      }

      if (user.phone && user.phone.trim() !== '') {
        if (!phoneRegex.test(user.phone)) {
          throw ERROR_CODES.INVALID_PHONE_FORMAT;
        }
      }

      // 사용자 등급 검증
      let r_idx;
      if (isNaN(user.role)) {
        r_idx = roleMap[user.role] || RmsRolesRepository.nameToIdx[user.role];
      } else {
        r_idx = parseInt(user.role);
      }

      if (!r_idx || !RmsRolesRepository.idxToDescription[r_idx]) {
        throw ERROR_CODES.NOT_FOUND_ROLE;
      }

      // 최고 관리자 등급 방지
      if (r_idx === RmsRolesRepository.SUPER_ADMIN_IDX) {
        throw ERROR_CODES.FORBIDDEN_USER_ROLE;
      }

      if (user.is_sub_account) {
        // 상위계정 이메일로 계정 찾기
        const parentEmail = user.parent_email.toLowerCase();
        let parentUser;

        if (emailCache.has(parentEmail)) {
          parentUser = emailCache.get(parentEmail);
        } else {
          parentUser = await userRep.findByEmail(parentEmail);
          if (parentUser) {
            emailCache.set(parentEmail, parentUser);
          }
        }

        if (!parentUser) {
          throw ERROR_CODES.PARENT_EMAIL_NOT_FOUND;
        }

        // 상위계정의 USER_MANAGEMENT 권한 확인
        const parentWithPermission = await userRep.findUserByIdxAndPermission(parentUser.idx, 'USER_MANAGEMENT');
        if (!parentWithPermission) {
          throw ERROR_CODES.PARENT_ACCOUNT_NO_PERMISSION;
        }

        // 하위계정용 데이터 준비
        subUsers.push({
          name: user.name,
          organization: user.organization,
          r_idx: r_idx,
          phone: user.phone || '',
          parent_idx: parentUser.idx,
          email: parentEmail,  // 상위계정의 이메일
          originalIndex: i
        });

      }
      else {
        // 상위 계정 처리
        // 이메일 형식 검증
        if (!emailRegex.test(user.email)) {
          throw ERROR_CODES.INVALID_EMAIL_FORMAT;
        }

        // 이메일 중복 검증
        const email = user.email.toLowerCase();
        if (existingEmails.has(email)) {
          throw ERROR_CODES.ALREADY_CREATED_USER;
        }

        // 일반 사용자용 데이터 준비
        normalUsers.push({
          name: user.name,
          organization: user.organization,
          r_idx: r_idx,
          email: email,
          phone: user.phone || '',
          originalIndex: i
        });

        existingEmails.add(email); // 이미 확인된 이메일 추가
      }

      // 유효성 검사 통과 플래그
      validations[i] = true;

    } catch (err) {
      // 유효성 검사 실패 기록
      validations[i] = false;

      // 실패 결과에 추가
      results.failed.push({
        name: user.name || 'unknown',
        email: user.email || user.parent_email || 'unknown',
        is_sub_account: user.is_sub_account || false,
        code: err.code || ERROR_CODES.UNEXPECTED_ERROR.code,
        message: err.message || ERROR_CODES.UNEXPECTED_ERROR.message
      });
    }
  }

  // 일반 사용자 일괄 등록
  if (normalUsers.length > 0) {
    try {
      const createResult = await userRep.createUsers(normalUsers.map(user => ({
        name: user.name,
        organization: user.organization,
        r_idx: user.r_idx,
        email: user.email,
        phone: user.phone,
        parent_idx: null
      })));

      if (createResult.success) {
        // 성공한 사용자 처리
        let insertId = createResult.insertId;

        // 등록 완료된 사용자들에 대한 이메일 발송 및 결과 기록
        for (const user of normalUsers) {
          const createdUser = {
            idx: insertId++,
            name: user.name,
            email: user.email,
            organization: user.organization,
            r_idx: user.r_idx,
            phone: user.phone
          };

          results.success.push({
            name: user.name,
            email: user.email,
            is_sub_account: false,
            idx: createdUser.idx
          });

          // 등록 토큰 생성 및 이메일 발송
          try {
            await rgstTokenRep.expireTokens(createdUser.idx);
            const token = await rgstTokenRep.createToken(createdUser.idx, createdUser.email);
            if (token.success) {
              sendEmail(createMailFormat(createdUser, req, token.token));
            }
          } catch (err) {
            logger.error(`Failed to create registration token for user ${createdUser.email}:`, err);
            // 이메일 발송 실패는 사용자 생성 자체를 실패로 처리하지 않음
          }
        }
      } else {
        // 일괄 생성 실패 시 모든 일반 사용자를 실패로 처리
        for (const user of normalUsers) {
          results.failed.push({
            name: user.name,
            email: user.email,
            is_sub_account: false,
            code: ERROR_CODES.CREATE_USER_FAILED.code,
            message: ERROR_CODES.CREATE_USER_FAILED.message
          });
        }
      }
    } catch (err) {
      logger.error('Error creating normal users:', err);
      // 일괄 생성 중 오류 발생 시 모든 일반 사용자를 실패로 처리
      for (const user of normalUsers) {
        results.failed.push({
          name: user.name,
          email: user.email,
          is_sub_account: false,
          code: ERROR_CODES.CREATE_USER_FAILED.code,
          message: err.message || ERROR_CODES.CREATE_USER_FAILED.message
        });
      }
    }
  }

  // 하위계정 일괄 등록
  if (subUsers.length > 0) {
    try {
      const createResult = await userRep.createUsers(subUsers.map(user => ({
        name: user.name,
        organization: user.organization,
        r_idx: user.r_idx,
        email: user.email,  // 상위계정 이메일
        phone: user.phone,
        parent_idx: user.parent_idx
      })));

      if (createResult.success) {
        // 성공한 하위계정 처리
        let insertId = createResult.insertId;

        for (const user of subUsers) {
          const createdUser = {
            idx: insertId++,
            name: user.name,
            email: user.email,
            organization: user.organization,
            r_idx: user.r_idx,
            phone: user.phone,
            parent_idx: user.parent_idx
          };

          results.success.push({
            name: user.name,
            email: user.email,  // 상위계정 이메일
            is_sub_account: true,
            idx: createdUser.idx
          });

          // 하위계정도 등록 토큰 생성 및 이메일 발송
          try {
            await rgstTokenRep.expireTokens(createdUser.idx);
            const token = await rgstTokenRep.createToken(createdUser.idx, createdUser.email);
            if (token.success) {
              sendEmail(createMailFormat(createdUser, req, token.token));
            }
          } catch (err) {
            logger.error(`Failed to create registration token for sub user ${createdUser.name}:`, err);
            // 이메일 발송 실패는 사용자 생성 자체를 실패로 처리하지 않음
          }
        }
      } else {
        // 일괄 생성 실패 시 모든 하위계정을 실패로 처리
        for (const user of subUsers) {
          results.failed.push({
            name: user.name,
            email: user.email,
            is_sub_account: true,
            code: ERROR_CODES.CREATE_USER_FAILED.code,
            message: ERROR_CODES.CREATE_USER_FAILED.message
          });
        }
      }
    } catch (err) {
      logger.error('Error creating sub users:', err);
      // 일괄 생성 중 오류 발생 시 모든 하위계정을 실패로 처리
      for (const user of subUsers) {
        results.failed.push({
          name: user.name,
          email: user.email,
          is_sub_account: true,
          code: ERROR_CODES.CREATE_USER_FAILED.code,
          message: err.message || ERROR_CODES.CREATE_USER_FAILED.message
        });
      }
    }
  }

  return results;
};

const parseFile = async (file) => {
  const mimeType = file.mimetype;

  if (mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mimeType === 'application/vnd.ms-excel') {
    return parseExcelFile(file.buffer);
  }
  else {
    throw ERROR_CODES.INVALID_FILE_FORMAT;
  }
};


const createUsersByFile = wrapAsyncDBController(async (req, res) => {
  try {
    // 파일 업로드 처리
    const fileResult = await new Promise((resolve, reject) => {
      upload(req, res, (err) => {
        if (err) {
          if (err instanceof errors.BaseCustomError) {
            reject(err);
          } else {
            reject(ERROR_CODES.INVALID_FILE);
          }
        } else if (!req.file) {
          reject(ERROR_CODES.INVALID_FILE);
        } else {
          resolve(req.file);
        }
      });
    });

    // 파일 파싱
    let users;
    try {
      users = await parseFile(fileResult);
      if (!users || users.length === 0) {
        throw ERROR_CODES.NO_VALID_USER_DATA_FOUND;
      }
    }
    catch (err) {
      if (err instanceof errors.BaseCustomError) {
        throw err;
      }
      logger.error('File parsing error:', err);
      throw ERROR_CODES.INVALID_FILE_FORMAT;
    }

    // 사용자 등록 처리
    const results = await processUserRegistration(users, req);

    // 결과 반환
    return res.success(
      SUCCESS_CODES.CREATE_USERS_BY_FILE,
      {
        total: users.length,
        success: results.success.length,
        failed: results.failed.length,
        details: results
      }
    );
  } catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error('Error in createUsersByFile:', error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  getUsers,
  createUser,
  deleteUsers,
  getUser,
  updateUser,
  deleteUser,
  createUsersByFile,
};