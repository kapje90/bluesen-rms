const crypto = require('crypto');
const logger = require('../../../logger');

const { wrapAsyncDBController } = require('../../middleware/asyncWrapper');

const AuthService = require('../../core/service/auth');
const TokenService = require('../../core/service/token');
const AlarmService = require('../../core/service/alarm');

const RmsPasswordResetTokenRepository = require('../../core/repository/passwordResetToken');
const RmsVerificationCodeRepository = require('../../core/repository/verificationCode');
const RmsUserCredentialRepository = require('../../core/repository/userCredential');
const RmsRolesRepository = require('../../core/repository/roles');
const RmsUserRepository = require('../../core/repository/user');

const {
  createVerificationMailFormat,
  createResetMailFormat
} = require('./utils');
const { sendEmail } = require('../../../config/email');

const errors = require('../../utils/response/errors');

const SUCCESS_CODES = {
  SEND_VERIFICATION: "CTR_AUTH_ACCT_001",
  FIND_ID: "CTR_AUTH_ACCT_002",
  RESET_PASSWORD: "CTR_AUTH_ACCT_003",
};

const ERROR_CODES = {
  UNEXPECTED_ERROR:
    new errors.InternalServerError(
      "ERR_CTR_AUTH_ACCT_001",
      "Error in unexpected account processing"
    ),
  NOT_FOUND_VERIFI_TYPE: new errors.BadRequestError(
    "ERR_CTR_AUTH_ACCT_002",
    "Type of authentication code request not found"
  ),
  NOT_FOUND_USER: new errors.BadRequestError(
    "ERR_CTR_AUTH_ACCT_003",
    "User not found"
  ),
  CANNOT_CREATE_CODE: new errors.InternalServerError(
    "ERR_CTR_AUTH_ACCT_004",
    "Unable to generate authentication code due to server error."
  ),
  CODE_MISMATCHED: new errors.BadRequestError(
    "ERR_CTR_AUTH_ACCT_005",
    "Code information does not match."
  ),
  ALREADY_EXPIRED: new errors.BadRequestError(
    "ERR_CTR_AUTH_ACCT_006",
    "This request has already expired."
  ),
  UNKNOWN_CREDIENTIAL: new errors.BadRequestError(
    "ERR_CTR_AUTH_ACCT_007",
    "Unknown credentials"
  ),
  FIND_ID_UNDEXPECTED: new errors.InternalServerError(
    "ERR_CTR_AUTH_ACCT_008",
    "an unexpected problem during processing"
  ),
  RESET_PW_UNDEXPECTED: new errors.InternalServerError(
    "ERR_CTR_AUTH_ACCT_009",
    "an unexpected problem during processing"
  ),
  FORBIDDEN_USER: new errors.ForbiddenError(
    "ERR_CTR_AUTH_ACCT_010",
    "Who is prohibited from requesting"
  ),
  NOT_ALLOW_USER: new errors.ForbiddenError(
    "ERR_CTR_AUTH_ACCT_011",
    "Banned as a user of a child account"
  ),
};

/**
 * 간단한 본인인증 코드 생성기
 * 혼동되기 쉬운 문자(I, O, 0, 1)를 제외하고 영문 대문자와 숫자로 구성된 6자리 코드 생성
 * 경우의 수 (24 + 8) ^ 6 = 1,073,741,824(10억개)
 */
const _generateVerificationCode = () => {
  const charset = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const codeLength = 6;

  let code = '';

  const randomBytes = crypto.randomBytes(codeLength);
  for (let i = 0; i < codeLength; i++) {
    const randomIndex = randomBytes[i] % charset.length;
    code += charset[randomIndex];
  }

  return code;
};

const sendVerification = wrapAsyncDBController(async (req, res) => {
  try {
    const {
      type,
      name,
      email,
      userId,
    } = req.body;

    const userRep = new RmsUserRepository(req.dbConn);
    const verifiRep = new RmsVerificationCodeRepository(req.dbConn);

    let user = null;
    if (type === RmsVerificationCodeRepository.PURPOSE_FIND_ID) {
      user = await userRep.findByEmail(email);
      if (user && user.name !== name)
        user = null;
    }
    else if (type === RmsVerificationCodeRepository.PURPOSE_RESET_PASSWORD) {
      user = await userRep.findById(userId);
      if (user && user.parent_idx) // 하위계정일 경우엔 못찾음
        throw ERROR_CODES.NOT_ALLOW_USER;
    }
    else throw ERROR_CODES.NOT_FOUND_VERIFI_TYPE;

    if (!user) throw ERROR_CODES.NOT_FOUND_USER;
    if (user.r_idx === RmsRolesRepository.SUPER_ADMIN_IDX)
      throw ERROR_CODES.FORBIDDEN_USER;

    const code = _generateVerificationCode();
    await verifiRep.expireCode(user.idx, type);
    const result = await verifiRep.createCode(type, user.idx, code);
    if (!result.success) throw ERROR_CODES.CANNOT_CREATE_CODE;

    const logText = `reqId: ${result.request_id}, idx: ${user.idx}, name: ${user.name} email: ${user.email}`;
    sendEmail(createVerificationMailFormat(user, code))
      .then(() => logger.info(`send verification code success`, logText))
      .catch(() => logger.error(`send verification code fail`, logText));

    return res.success(SUCCESS_CODES.SEND_VERIFICATION, {
      userId,
      name: user.name,
      email: user.email,
      requestId: result.request_id,
    });
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const findId = wrapAsyncDBController(async (req, res) => {
  try {
    const {
      name,
      email,
      requestId,
      code,
    } = req.body;

    const userRep = new RmsUserRepository(req.dbConn);
    const verifiRep = new RmsVerificationCodeRepository(req.dbConn);

    const user = await userRep.findByEmail(email);

    if (!user) throw ERROR_CODES.CODE_MISMATCHED;
    if (user.name !== name) throw ERROR_CODES.CODE_MISMATCHED;

    const verify = await verifiRep.findByRequestIdAndPurpose(
      requestId,
      RmsVerificationCodeRepository.PURPOSE_FIND_ID
    );

    if (!verify) throw ERROR_CODES.CODE_MISMATCHED;
    if (verify.isExpired) throw ERROR_CODES.ALREADY_EXPIRED;
    if (!(await verify.verifyCode(code)))
      throw ERROR_CODES.CODE_MISMATCHED;

    const result = await verifiRep.markAsChecked(
      requestId,
      RmsVerificationCodeRepository.PURPOSE_FIND_ID
    );
    if (!result)
      throw ERROR_CODES.FIND_ID_UNDEXPECTED;

    const userCredentialRep = new RmsUserCredentialRepository(req.dbConn);
    const credential = await userCredentialRep.findByUIdx(user.idx);
    if (!credential) throw ERROR_CODES.UNKNOWN_CREDIENTIAL;

    return res.success(SUCCESS_CODES.FIND_ID, {
      name: user.name,
      userId: credential.id,
    });
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const resetPassword = wrapAsyncDBController(async (req, res) => {
  try {
    const {
      name,
      userId,
      requestId,
      code
    } = req.body;
    const userRep = new RmsUserRepository(req.dbConn);
    const verifiRep = new RmsVerificationCodeRepository(req.dbConn);

    const user = await userRep.findById(userId);

    if (!user) throw ERROR_CODES.CODE_MISMATCHED;
    if (user.name !== name) throw ERROR_CODES.CODE_MISMATCHED;

    const verify = await verifiRep.findByRequestIdAndPurpose(
      requestId,
      RmsVerificationCodeRepository.PURPOSE_RESET_PASSWORD
    );

    if (!verify) throw ERROR_CODES.CODE_MISMATCHED;
    if (verify.isExpired) throw ERROR_CODES.ALREADY_EXPIRED;
    if (!(await verify.verifyCode(code)))
      throw ERROR_CODES.CODE_MISMATCHED;

    const result = await verifiRep.markAsChecked(
      requestId,
      RmsVerificationCodeRepository.PURPOSE_RESET_PASSWORD
    );
    if (!result)
      throw ERROR_CODES.RESET_PW_UNDEXPECTED;

    try {
      const pwrsTokenRep = new RmsPasswordResetTokenRepository(req.dbConn);
      await pwrsTokenRep.expireTokens(user.idx);
      const token = await pwrsTokenRep.createToken(user.idx, user.email);
      if (token.success) {
        const logText = `reqId: ${requestId}, idx: ${user.idx}, name: ${user.name} email: ${user.email}`;
        sendEmail(createResetMailFormat(user, req, token.token))
          .then(() => logger.info(`send password reset url success`, logText))
          .catch(() => logger.error(`send password reset url fail`, logText));
      }
    }
    catch (err) { logger.error('create fail pwrsToken', err); }

    return res.success(SUCCESS_CODES.RESET_PASSWORD, true);
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  sendVerification,
  findId,
  resetPassword,
};