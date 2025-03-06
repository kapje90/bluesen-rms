const { wrapAsyncDBController } = require('../../../../middleware/asyncWrapper');
const { errors } = require('../../../../utils/response');
const { simple: jwtSimple } = require('../../../../utils/jwt');

const RmsUserRepository = require('../../../../core/repository/user');
const RmsUserCredentialRepository = require('../../../../core/repository/userCredential');
const RmsPasswordResetTokenRepository = require('../../../../core/repository/passwordResetToken');
const RmsRolesRepository = require('../../../../core/repository/roles');

const TokenService = require('../../../../core/service/token');

const SIMPLE_TOKEN_NAME = 'passwordReset';

module.exports = wrapAsyncDBController(async (req, res, next) => {
  const { token } = req.params;

  const resetPwTokenRep = new RmsPasswordResetTokenRepository(req.dbConn);
  const foundToken = await resetPwTokenRep.findByToken(token);
  if (!foundToken) return next(); // 토큰이 없으면
  if (foundToken.isExpired) throw new errors.GoneError(); // 만료되었을 경우

  const userRep = new RmsUserRepository(req.dbConn);
  const user = await userRep.findByIdx(foundToken.u_idx);
  if (!user) return next(); // 사용자를 찾지 못하면
  if (user.r_idx === RmsRolesRepository.SUPER_ADMIN_IDX)
    throw new errors.ForbiddenError();


  let parentUser = null;
  if (user.parent_idx) {
    parentUser = await userRep.findByIdx(user.parent_idx) ?? null;
  }

  const userCredentialRep = new RmsUserCredentialRepository(req.dbConn);
  const credential = await userCredentialRep.findByUIdx(user.idx);
  if (!credential) { //인증정보가 없다면
    if (token) await resetPwTokenRep.markAsUsed(token); // 토큰이 있다면
    return next();
  }

  if (!req.cookies[SIMPLE_TOKEN_NAME]) {
    const tokenData = jwtSimple.createSimpleToken({
      name: SIMPLE_TOKEN_NAME,
      code: token,
      expiresIn: '1h',
      payload: { idx: user.idx }
    });

    const tokenService = new TokenService(req.headers, req.cookies, res);
    tokenService.setSimpleToken(tokenData);
  }

  return res.render(
    'pages/desktop/auth/resetAuth',
    { user, parentUser, credential }
  );
});