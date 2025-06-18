const logger = require('../../../logger');

const { wrapAsyncDBController } = require('../../middleware/asyncWrapper');

const AuthService = require('../../core/service/auth');
const TokenService = require('../../core/service/token');
const AlarmService = require('../../core/service/alarm');

const RmsUserRepository = require('../../core/repository/user');

const { decodedToken } = require('../../utils/jwt')

const errors = require('../../utils/response/errors');

const SUCCESS_CODES = {
  SESSION: {
    NO_DETAIL: "CTR_AUTH_INFO_001",
    DETAIL: "CTR_AUTH_INFO_002",
  },
  LOGIN: {
    BROWSER: "CTR_AUTH_LOGIN_001",
    API: "CTR_AUTH_LOGIN_002",
  },
  LOGOUT: {
    BROWSER: "CTR_AUTH_LOGOUT_001",
    API: "CTR_AUTH_LOGOUT_002",
  },
  TOKEN_REFRESH: {
    BROWSER: "CTR_AUTH_TKNRF_001",
    API: "CTR_AUTH_TKNRF_002",
  },
  TOKNE_OK: {
    BROWSER: "CTR_AUTH_TKNOK_001",
    API: "CTR_AUTH_TKNOK_002",
  }
};

const ERROR_CODES = {
  SESSION: {
    UNEXPECTED_SESSION_ERROR:
      new errors.InternalServerError(
        "ERR_CTR_AUTH_INFO_001",
        "Error in unexpected session info processing"
      ),
  },
  LOGIN: {
    UNEXPECTED_LOGIN_ERROR:
      new errors.InternalServerError(
        "ERR_CTR_AUTH_LOGIN_001",
        "Error in unexpected login processing"
      ),
  },
  LOGOUT: {
    UNEXPECTED_TKNFR_ERROR:
      new errors.InternalServerError(
        "ERR_CTR_AUTH_LOGOUT_001",
        "Error in unexpected token logout processing"
      ),
  },
  TOKEN_REFRESH: {
    UNEXPECTED_TKNFR_ERROR:
      new errors.InternalServerError(
        "ERR_CTR_AUTH_TKNRF_001",
        "Error in unexpected token refresh processing"
      ),
  },
  TOKNE_OK: {
    UNEXPECTED_TKNOK_ERROR:
      new errors.InternalServerError(
        "ERR_CTR_AUTH_TKNOK_001",
        "Error in unexpected token ok processing"
      ),
  }
};

const _customCheckUsageFunc = (tokenUsage, checkUsage) => {
  if (checkUsage === 'browser' && tokenUsage === "webview") return true;

  return tokenUsage === checkUsage;
};

const sessionInfo = wrapAsyncDBController(async (req, res) => {
  try {
    const { detail = false, page = 1, size = 0 } = req.query;

    const authService = new AuthService(req.dbConn);
    const tokenService = new TokenService(req.headers, req.cookies, res);

    const resData = {
      isLogin: false,
      token: null,
    };

    const refreshTokenRaw = tokenService.getToken("refresh");
    if (refreshTokenRaw) {
      resData.token = authService.decodedToken(refreshTokenRaw);

      try {
        await authService.verifyRefreshToken(refreshTokenRaw);
        resData.isLogin = true;
      }
      catch { resData.isLogin = false; }

      if (detail) {
        try {
          const refreshToekn = await authService.verifyRefreshToken(refreshTokenRaw, { checkActiveSession: true });
          const currentSession = await authService.findSessionById(refreshToekn.founder);

          const allActivateSession = await authService.findAllActivateSession(refreshToekn.sub, page, size);
          allActivateSession.items = allActivateSession.items.map((value) => {
            return {
              id: value.id,
              created_info: JSON.parse(value.created_info),
              created_dt: value.created_dt,
              updated_info: JSON.parse(value.updated_info),
              expires_at: value.expires_at,
            };
          });

          resData.detail = {
            isRefreshable: true,
            currentSession: {
              id: currentSession.id,
              created_info: JSON.parse(currentSession.created_info),
              created_dt: currentSession.created_dt,
              updated_info: JSON.parse(currentSession.updated_info),
              expires_at: currentSession.expires_at,
            },
            allActivateSession: allActivateSession,
          };
        }
        catch (err) {
          logger.error(err);
          resData.detail = { isRefreshable: false };
        }
      }
    }

    res.success(
      detail ? SUCCESS_CODES.SESSION.DETAIL : SUCCESS_CODES.SESSION.NO_DETAIL,
      resData
    );
  }
  catch (error) {
    logger.error(error);
    throw ERROR_CODES.SESSION.UNEXPECTED_SESSION_ERROR;
  }
});

const login = wrapAsyncDBController(async (req, res) => {
  try {
    const authService = new AuthService(req.dbConn);
    const tokenService = new TokenService(req.headers, req.cookies, res);

    const info = Object.assign((req.useragent || {}), { ip: req.ip });
    const usage = tokenService.getUsageType();

    const result = await authService.login(
      req.body.id,
      req.body.pw,
      info,
      usage
    );

    if (usage === "browser" || usage === "webview") {
      tokenService.setJwtTokens(result.tokens);

      res.success(SUCCESS_CODES.LOGIN.BROWSER, true);
    }
    else if (usage === "api") {
      res.success(
        SUCCESS_CODES.LOGIN.API,
        {
          refresh_token: result.tokens.refresh.token,
          access_token: result.tokens.access.token
        }
      );
    }
    else {
      throw ERROR_CODES.LOGIN.UNEXPECTED_LOGIN_ERROR;
    }

    // AlarmService.userAlarmGenerateByUIdx({
    //   uIdx: result.user.idx,
    //   alarmItem: "LOGIN",
    //   additionalMessage: `• ${result.user.name}(#${result.user.idx}) • @로그인(${info.browser === 'Dart' ? 'Bluesen' : info.platform})`
    // });
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.LOGIN.UNEXPECTED_LOGIN_ERROR;
  }
});

const logout = wrapAsyncDBController(async (req, res) => {
  try {
    const authService = new AuthService(req.dbConn);
    const tokenService = new TokenService(req.headers, req.cookies, res);

    const info = Object.assign((req.useragent || {}), { ip: req.ip });
    const usage = tokenService.getUsageType();

    const refreshToken = tokenService.getToken("refresh");
    const refreshCsrf = tokenService.getCsrfToken();

    const rClaims = await authService.verifyRefreshToken(
      refreshToken,
      {
        csrfToken: refreshCsrf,
        checkUsage: usage,
        customCheckUsageFunc: _customCheckUsageFunc,
      }
    );

    const success = await authService.logout(rClaims, info);
    if (usage === "browser" || usage === "webview") {
      tokenService.clearJwtTokens();
      res.success(SUCCESS_CODES.LOGOUT.BROWSER, success);
    }
    else if (usage === "api") {
      res.success(SUCCESS_CODES.LOGOUT.API, success);
    }
    else {
      throw ERROR_CODES.LOGOUT.UNEXPECTED_TKNFR_ERROR;
    }

    // try {
    //   const user = await new RmsUserRepository(req.dbConn).findByIdx(rClaims.sub);
    //   AlarmService.userAlarmGenerateByUIdx({
    //     uIdx: rClaims.sub,
    //     alarmItem: "LOGOUT",
    //     additionalMessage: `• ${user?.name}(#${rClaims.sub}) • @로그아웃(${info.browser === 'Dart' ? 'Bluesen' : info.platform})`
    //   });
    // } catch (err) { logger.error(err); }
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      if (error.code === 'ERR_SRV_AUTH_006') {// session not found
        try {
          const tokenService = new TokenService(req.headers, req.cookies, res);
          const usage = tokenService.getUsageType();
          if (usage === "browser" || usage === "webview") {
            tokenService.clearJwtTokens();
          }
        } catch { }
      }
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.LOGOUT.UNEXPECTED_TKNFR_ERROR;
  }
});

const tokenRefresh = wrapAsyncDBController(async (req, res, next) => {
  const info = Object.assign((req.useragent || {}), { ip: req.ip });
  try {
    const authService = new AuthService(req.dbConn);
    const tokenService = new TokenService(req.headers, req.cookies, res);

    const usage = tokenService.getUsageType();

    const refreshToken = tokenService.getToken("refresh");
    const refreshCsrf = tokenService.getCsrfToken();


    const rClaims = await authService.verifyRefreshToken(
      refreshToken,
      {
        verifyCsrf: true,
        csrfToken: refreshCsrf,
        checkActiveSession: true,
        checkUsage: usage,
        customCheckUsageFunc: _customCheckUsageFunc,
      }
    );

    const tokens = await authService.refreshToken(rClaims, info);

    if (usage === "browser" || usage === "webview") {
      tokenService.setJwtTokens(tokens);
      res.success(SUCCESS_CODES.TOKEN_REFRESH.BROWSER, true);
    }
    else if (usage === "api") {
      res.success(
        SUCCESS_CODES.TOKEN_REFRESH.API,
        {
          refresh_token: tokens.refresh.token,
          access_token: tokens.access.token
        }
      );
    }
    else {
      throw ERROR_CODES.TOKEN_REFRESH.UNEXPECTED_TKNFR_ERROR;
    }
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      if (error.code === 'ERR_SRV_AUTH_005') { // session hijacking
        try {
          const authService = new AuthService(req.dbConn);
          const tokenService = new TokenService(req.headers, req.cookies, res);
          const usage = tokenService.getUsageType();
          const refreshToken = tokenService.getToken("refresh");
          const rClaims = decodedToken(refreshToken)

          logger.info(`session hijaked ip:${info.ip$}, token: ${JSON.stringify(rClaims)}`);
          await authService.logout(rClaims, info);
          if (usage === "browser" || usage === "webview") {
            tokenService.clearJwtTokens();
          }
          // AlarmService.userAlarmGenerateByUIdx({
          //   uIdx: req.user.id,
          //   alarmItem: "LOGOUT",
          //   additionalMessage: `• ${await req.user.data.name}(#${req.user.id}) • @비정상접속차단(${info.browser === 'Dart' ? 'Bluesen' : info.platform})`
          // });
        }
        catch(e) { logger.error(e) }
      }
      else if (error.code === 'ERR_SRV_AUTH_006' || error.code === 'ERR_SRV_AUTH_004') {// session not found and invalid token
        try {
          const tokenService = new TokenService(req.headers, req.cookies, res);
          const usage = tokenService.getUsageType();
          if (usage === "browser" || usage === "webview") {
            tokenService.clearJwtTokens();
          }
        } 
        catch(e) { logger.error(e) }
      }

      return next(error);
    }
    logger.error(error);
    throw ERROR_CODES.TOKEN_REFRESH.UNEXPECTED_TKNFR_ERROR;
  }
});

// TODO: tokenRefresh와 대부분이 겹침... 리팩토링 필요할 듯
const freshTokenRefresh = wrapAsyncDBController(async (req, res, next) => {
  const info = Object.assign((req.useragent || {}), { ip: req.ip });
  try {
    const { password } = req.body;

    const authService = new AuthService(req.dbConn);
    await authService.verifyPassword(req.user.id, password);

    const tokenService = new TokenService(req.headers, req.cookies, res);

    const usage = tokenService.getUsageType();

    const refreshToken = tokenService.getToken("refresh");
    const refreshCsrf = tokenService.getCsrfToken();

    const rClaims = await authService.verifyRefreshToken(
      refreshToken,
      {
        verifyCsrf: true,
        csrfToken: refreshCsrf,
        checkActiveSession: true,
        checkUsage: usage,
        customCheckUsageFunc: _customCheckUsageFunc,
      }
    );

    const tokens = await authService.refreshToken(rClaims, info, true);

    if (usage === "browser" || usage === "webview") {
      tokenService.setJwtTokens(tokens);
      res.success(SUCCESS_CODES.TOKEN_REFRESH.BROWSER, true);
    }
    else if (usage === "api") {
      res.success(
        SUCCESS_CODES.TOKEN_REFRESH.API,
        {
          refresh_token: tokens.refresh.token,
          access_token: tokens.access.token
        }
      );
    }
    else {
      throw ERROR_CODES.TOKEN_REFRESH.UNEXPECTED_TKNFR_ERROR;
    }
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      if (error.code === 'ERR_SRV_AUTH_005') { // session hijacking
        try {
          const authService = new AuthService(req.dbConn);
          const tokenService = new TokenService(req.headers, req.cookies, res);
          const usage = tokenService.getUsageType();
          const refreshToken = tokenService.getToken("refresh");
          const rClaims = decodedToken(refreshToken)

          logger.info(`session hijaked ip:${info.ip$}, token: ${JSON.stringify(rClaims)}`);
          await authService.logout(rClaims, info);
          if (usage === "browser" || usage === "webview") {
            tokenService.clearJwtTokens();
          }
          // AlarmService.userAlarmGenerateByUIdx({
          //   uIdx: req.user.id,
          //   alarmItem: "LOGOUT",
          //   additionalMessage: `• ${await req.user.data.name}(#${req.user.id}) • @비정상접속차단(${info.browser === 'Dart' ? 'Bluesen' : info.platform})`
          // });
        }
        catch(e) { logger.error(e) }
      }
      else if (error.code === 'ERR_SRV_AUTH_006') {// session not found
        try {
          const tokenService = new TokenService(req.headers, req.cookies, res);
          const usage = tokenService.getUsageType();
          if (usage === "browser" || usage === "webview") {
            tokenService.clearJwtTokens();
          }
        } 
        catch(e) { logger.error(e) }
      }

      return next(error);
    }
    logger.error(error);
    throw ERROR_CODES.TOKEN_REFRESH.UNEXPECTED_TKNFR_ERROR;
  }
});

const tokenOk = wrapAsyncDBController(async (req, res) => {
  try {
    const authService = new AuthService(req.dbConn);
    const tokenService = new TokenService(req.headers, req.cookies, res);

    const info = Object.assign((req.useragent || {}), { ip: req.ip });
    const usage = tokenService.getUsageType();

    const refreshToken = tokenService.getToken("refresh");
    const refreshCsrf = tokenService.getCsrfToken();

    const rClaims = await authService.verifyRefreshToken(
      refreshToken,
      {
        verifyCsrf: true,
        csrfToken: refreshCsrf,
        checkUsage: usage,
        customCheckUsageFunc: _customCheckUsageFunc,
      }
    );
    const success = await authService.activateSession(rClaims, info);
    if (rClaims.usage === 'browser' || rClaims.usage === 'webview')
      res.success(SUCCESS_CODES.TOKNE_OK.BROWSER, success);
    else
      res.success(SUCCESS_CODES.TOKNE_OK.API, success);
  }
  catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error(error);
    throw ERROR_CODES.TOKNE_OK.UNEXPECTED_TKNOK_ERROR;
  }
});

module.exports = {
  sessionInfo,
  login,
  logout,
  tokenRefresh,
  freshTokenRefresh,
  tokenOk,
  CORE_SUCCESS_CODES: SUCCESS_CODES,
  CORE_ERROR_CODES: ERROR_CODES,
};