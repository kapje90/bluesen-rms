const logger = require('../../../logger');

const { wrapAsyncDBController } = require('../../middleware/asyncWrapper');

const AuthService = require('../../core/service/auth');
const TokenService = require('../../core/service/token');

const RmsUserRepository = require('../../core/repository/user');
const RmsUserCredentialRepository = require('../../core/repository/userCredential');
const RmsRegistrationTokenRepository = require('../../core/repository/registrationToken');
const RmsPasswordResetTokenRepository = require('../../core/repository/passwordResetToken');
const RmsUserSettingRepository = require('../../core/repository/userSetting');
const RmsRolesRepository = require('../../core/repository/roles');

const { RmsUserCredential } = require('../../core/model/schema/userCredential');

const { isEmail } = require('../../utils/data');

const errors = require('../../utils/response/errors');

const SUCCESS_CODES = {
  GET: 'CTR_AUTH_USER_001',
  UPDATE: 'CTR_AUTH_USER_002',
  WITHDRAWAL: 'CTR_AUTH_USER_003',
  CREATE_PW: 'CTR_AUTH_USER_004',
  UPDATE_PW: 'CTR_AUTH_USER_005',
  GET_ALARM_SETTING: 'CTR_AUTH_USER_005',
  CREATE_ALARM_SETTING: 'CTR_AUTH_USER_006',
  UPDATE_PW_BY_FORGOT: 'CTR_AUTH_USER_007',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_AUTH_USER_001',
    'Unexpected exceptions during operations related to user information'
  ),
  WITHDRAWAL_FAIL: new errors.BadRequestError(
    'ERR_CTR_AUTH_USER_002',
    'Failed withdrawal'
  ),
  ALREADY_EXISTED_PW: new errors.BadRequestError(
    'ERR_CTR_AUTH_USER_003',
    'Password already exists'
  ),
  NOT_EXISTED_PW: new errors.BadRequestError(
    'ERR_CTR_AUTH_USER_004',
    'Password does not exist'
  ),
  INVALID_ID: new errors.BadRequestError(
    'ERR_CTR_AUTH_USER_005',
    'Invalid ID'
  ),
  INVALID_ID_NO_EMAIL: new errors.BadRequestError(
    'ERR_CTR_AUTH_USER_006',
    'Child accounts cannot use ID by email'
  ),
  FORBIDDEN_USER_MODIFY: new errors.ForbiddenError(
    'ERR_CTR_AUTH_USER_007',
    'users prohibited from modifying'
  ),
};

const _cleanUserAgent = (data) => { // TODO: 세션을 생성할 때에도 사용...
  const features = Object.entries(data)
    .filter(([key, value]) => key.startsWith('is') && value === true)
    .map(([key]) => key.replace('is', '').toLowerCase());

  return {
    platform: data.platform,
    os: data.os,
    browser: data.browser,
    version: data.version,
    features,
    source: data.source
  };
};

const getUserInfo = wrapAsyncDBController(async (req, res) => {
  try {
    const authService = new AuthService(req.dbConn);
    const userInfo = await authService.findUserInfoByUIdx(req.user.id);

    try {
      userInfo.available_session_details = JSON.parse(userInfo.available_session_details);
    }
    catch {
      userInfo.available_session_details = [];
    }

    userInfo.available_session_details.forEach(detail => {
      try {
        detail.created_info = JSON.parse(detail.created_info);
        detail.created_info = _cleanUserAgent(detail.created_info);
      }
      catch {
        detail.created_info = {};
      }

      try {
        detail.updated_info = JSON.parse(detail.created_info);
        detail.updated_info = _cleanUserAgent(detail.created_info);
      }
      catch {
        detail.updated_info = {};
      }
    });

    res.success(SUCCESS_CODES.GET, userInfo);
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const updateUserInfo = wrapAsyncDBController(async (req, res) => {
  try {
    const {
      name, organization, r_idx, email, phone
    } = req.body;

    const userRep = new RmsUserRepository(req.dbConn);
    const isSuccess = await userRep.update(req.user.id, {
      name,
      organization,
      r_idx,
      email,
      phone
    });

    res.success(SUCCESS_CODES.UPDATE, isSuccess);
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const withdrawalUserInfo = wrapAsyncDBController(async (req, res) => {
  try {
    const info = Object.assign((req.useragent || {}), { ip: req.ip });
    const userRep = new RmsUserRepository(req.dbConn);
    const isSuccess = await userRep.withdrawal(req.user.id);

    const userCredentialRep = new RmsUserCredentialRepository(req.dbConn);
    const isSuccess2 = await userCredentialRep.delete(req.user.id);

    if (isSuccess && isSuccess2) {
      const authService = new AuthService(req.dbConn);
      const tokenService = new TokenService(req.headers, req.cookies, res);

      const refreshToken = tokenService.getToken("refresh");
      if (refreshToken) {
        const finalSuccess = authService.logout(refreshToken, info);
        if (finalSuccess)
          return res.success(SUCCESS_CODES.WITHDRAWAL, true);
      }
    }

    throw ERROR_CODES.WITHDRAWAL_FAIL;
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const createPassword = wrapAsyncDBController(async (req, res) => {
  try {
    const { idx } = req.params;
    const userRep = new RmsUserRepository(req.dbConn);
    const user = await userRep.findByIdx(idx);
    const userCredentialRep = new RmsUserCredentialRepository(req.dbConn);
    const usercredential = await userCredentialRep.findByUIdx(user.idx);

    if (usercredential) throw ERROR_CODES.ALREADY_EXISTED_PW;

    const { id, password } = req.body;

    if (isEmail(id)) {
      if (user.parent_idx) throw ERROR_CODES.INVALID_ID_NO_EMAIL;
      if (user.email !== id) throw ERROR_CODES.INVALID_ID;
    }

    const isSuccess = await userCredentialRep.create({
      u_idx: user.idx,
      id,
      pw: await RmsUserCredential.hashPassword(password),
    });

    const rep = new RmsRegistrationTokenRepository(req.dbConn);
    await rep.markAsUsedByUIdx(user.idx);

    new TokenService(req.headers, req.cookies, res).clearSimpleToken('registration');
    res.success(SUCCESS_CODES.CREATE_PW, isSuccess);
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});
createPassword.registrationTokenValidator = async (req, conn) => {
  try {
    const rep = new RmsRegistrationTokenRepository(conn);
    // TODO: idx와 email 중 뭘로? 일단 email
    const token = await rep.findByUIdx(req.params.idx ?? '');
    return token?.token?.toString('hex') ?? '';
  }
  catch (error) {
    logger.error('Failed to validate registration token:', error);
    return '';
  }
};

const updatePassword = wrapAsyncDBController(async (req, res) => {
  try {
    const userCredentialRep = new RmsUserCredentialRepository(req.dbConn);
    const usercredential = await userCredentialRep.findByUIdx(req.user.id);

    if (!usercredential) throw ERROR_CODES.NOT_EXISTED_PW;

    const { password } = req.body;

    const isSuccess = await userCredentialRep.updatePassword(
      req.user.id,
      await RmsUserCredential.hashPassword(password)
    );

    res.success(SUCCESS_CODES.UPDATE_PW, isSuccess);
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const updatePasswordByForgot = wrapAsyncDBController(async (req, res) => {
  try {
    const { idx } = req.params;
    const userRep = new RmsUserRepository(req.dbConn);
    const userCredentialRep = new RmsUserCredentialRepository(req.dbConn);

    const user = await userRep.findByIdx(idx);
    if (user.r_idx === RmsRolesRepository.SUPER_ADMIN_IDX)
      throw ERROR_CODES.FORBIDDEN_USER_MODIFY;

    const usercredential = await userCredentialRep.findByUIdx(idx);
    if (!usercredential) throw ERROR_CODES.NOT_EXISTED_PW;

    const { password } = req.body;

    const isSuccess = await userCredentialRep.updatePassword(
      idx,
      password
    );

    const rep = new RmsPasswordResetTokenRepository(req.dbConn);
    await rep.markAsUsedByUIdx(user.idx);

    new TokenService(req.headers, req.cookies, res).clearSimpleToken('passwordReset');
    res.success(SUCCESS_CODES.UPDATE_PW_BY_FORGOT, isSuccess);
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});
updatePasswordByForgot.passwordResetTokenValidator = async (req, conn) => {
  try {
    const rep = new RmsPasswordResetTokenRepository(conn);
    const token = await rep.findByUIdx(req.params.idx ?? '');
    return token?.token?.toString('hex') ?? '';
  }
  catch (error) {
    logger.error('Failed to validate password reset token:', error);
    return '';
  }
};

const createAlarmSetting = wrapAsyncDBController(async (req, res, next) => {
  const u_idx = req.user.id;

  try {
    const userSettingRep = new RmsUserSettingRepository(req.dbConn);
    const result = await userSettingRep.create({
      u_idx, key: 'alarm', json: JSON.stringify(req.body)
    });

    return res.success(SUCCESS_CODES.CREATE_ALARM_SETTING, result);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const getAlarmSetting = wrapAsyncDBController(async (req, res, next) => {
  try {
    const userSettingRep = new RmsUserSettingRepository(req.dbConn);
    const result = await userSettingRep.findJsonByPrimaryKey(req.user.id, 'alarm');

    return res.success(SUCCESS_CODES.GET_ALARM_SETTING, result);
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
  getUserInfo,
  updateUserInfo,
  withdrawalUserInfo,
  createPassword,
  updatePassword,
  updatePasswordByForgot,
  createAlarmSetting,
  getAlarmSetting,
};