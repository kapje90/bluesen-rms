const { wrapAsyncDBController } = require('../../../../middleware/asyncWrapper');
const { errors } = require('../../../../utils/response');

const RmsUserRepository = require('../../../../core/repository/user');
const RmsUserCredentialRepository = require('../../../../core/repository/userCredential')
const RmsRegistrationTokenRepository = require('../../../../core/repository/registrationToken');

module.exports = wrapAsyncDBController(async (req, res, next) => {
  const { token } = req.params;

  const rgstTokenRep = new RmsRegistrationTokenRepository(req.dbConn);
  const foundToken = await rgstTokenRep.findByToken(token);
  if (!foundToken) return next(); // 토큰이 없으면

  const userRep = new RmsUserRepository(req.dbConn);
  const user = await userRep.findByIdx(foundToken.u_idx);
  if (!user) return next(); // 사용자를 찾지 못하면

  const userCredentialRep = new RmsUserCredentialRepository(req.dbConn);
  const credential = await userCredentialRep.findByUIdx(user.idx);
  if(credential) { //인증정보가 있다면
    if(token) await rgstTokenRep.markAsUsed(token) // 토큰이 있다면
    return next(); 
  }

  return res.render(
    'pages/desktop/auth/certified',
    { user }
  );
});