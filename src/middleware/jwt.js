const express = require('express');

const TokenService = require('../core/service/token');
const AuthService = require('../core/service/auth');
const PermissionsRepository = require('../core/repository/permissions');
const RolesRepository = require('../core/repository/roles');
const UserRepository = require('../core/repository/user');
const errors = require('../utils/response/errors');
const jwt = require('../utils/jwt');
const { withTransaction } = require('../../config/db');
const logger = require('../../logger');


const ERROR_CODES = {
  REQUIREMENT_CREDENTIALS: new errors.UnauthorizedError(
    'ERR_MDD_JWT_001',
    'Authentication information is required.',
    true
  ),
  BEFORE_INIT: new errors.InternalServerError(
    'ERR_MDD_JWT_002',
    "The server's initial settings are less than or have been mishandled. Please try again in a moment",
    true
  )
};

const SUPERADMIN_ROLE_IDX = RolesRepository.nameToIdx['SUPER_ADMIN'] ?? 1;
const ADMIN_ROLE_IDX = RolesRepository.nameToIdx['ADMIN'] ?? 2;
const USER_ROLE_IDX = RolesRepository.nameToIdx['USER'] ?? 3;

/**
 * 액세스 토큰 요구 미들웨어
 * @param {Object} options
 * @param {boolean} [options.csrf=false] - csrf 검사를 수행할지 여부
 * @param {boolean} [options.fresh=false] - 인증 정보를 수정할 수 있는 토큰인지 확인
 * @param {boolean} [options.checkLogout=false] - 세션 테이블에 세션이 존재하는지 확인
 * @param {Array<string>} [options.permissions] - 권한 명으로 권한 확인
 * @param {false|string} [options.checkRole=false] 허용되는 역할 문자열
 * @param {boolean} [options.useHierarchyRole=true] 역할 감사시 계층적으로 허용
 * @returns {express.RequestHandler}
 */
const requireAccessToken = (options = {}) => {
  let permisisons = [];
  if (options.permissions) {
    const optionsPermissions = options.permissions || [];
    permisisons = PermissionsRepository.findAllByNames(optionsPermissions);
    if (permisisons.length !== optionsPermissions.length) {
      throw ERROR_CODES.BEFORE_INIT;
    }
  }

  return async (req, res, next) => {
    await withTransaction(async (conn) => {
      try {
        const tokenService = new TokenService(req.headers, req.cookies);
        const token = tokenService.getToken('access');

        if (!token) {
          throw ERROR_CODES.REQUIREMENT_CREDENTIALS;
        }

        const userPermissions = tokenService.getToken("permission");
        const decodedToken = await new AuthService(conn).verifyAccessToken(token, {
          verifyCsrf: options.csrf,
          csrfToken: tokenService.getCsrfToken('access'),
          verifyFresh: options.fresh,
          checkActiveSession: options.checkLogout,
          checkPermissionToken: options.permissions || options.checkRole ? userPermissions : false,
          requiredPermissions: permisisons,
          checkRole: options.checkRole,
          useHierarchyRole: options.useHierarchyRole,
        });

        const dataPromise = new UserRepository(conn).findByIdx(decodedToken.sub).catch(err => null);
        req.user = {
          id: decodedToken.sub,
          founder: decodedToken.founder,
          data: new Proxy(dataPromise, {
            get: (target, prop) => {
              if (prop === 'then' || prop === 'catch' || prop === 'finally') {
                return target[prop].bind(target);
              }

              return target.then(data => data?.[prop] ?? null);
            }
          }),
          userPermissions: new Proxy({
            _parsed: null,
            _raw: userPermissions
          }, {
            get: (target, prop) => {
              if (prop === '_raw') return target._raw;
              if (!target._parsed) {
                try {
                  const decoded = jwt.decodedToken(target._raw);
                  target._parsed = jwt.utils.decompressArray(decoded.permissions);
                } catch (err) {
                  logger.error('Failed to parse permissions:', err);
                  target._parsed = [];
                }
              }

              if (Array.prototype[prop]) {
                return target._parsed[prop].bind(target._parsed);
              }

              return target[prop];
            },
          }),
        };

        next();
      } catch (error) {
        next(error);
      }
    });
  };
};

/**
 * 액세스 토큰을 요구하고 필요시 리프레시하는 미들웨어
 * @param {Object} options - requireAccessToken과 동일한 옵션
 * @param {boolean} [options.csrf=false] - csrf 검사를 수행할지 여부
 * @param {boolean} [options.fresh=false] - 인증 정보를 수정할 수 있는 토큰인지 확인
 * @param {boolean} [options.checkLogout=false] - 세션 테이블에 세션이 존재하는지 확인
 * @param {Array<string>} [options.permissions] - 권한 명으로 권한 확인
 * @param {false|string} [options.checkRole=false] 허용되는 역할 문자열
 * @param {boolean} [options.useHierarchyRole=true] 역할 감사시 계층적으로 허용
 * @returns {express.RequestHandler}
 */
const requireAccessTokenWithRefresh = (options = {}) => {
  const baseRequireAccessToken = requireAccessToken(options);

  return async (req, res, next) => {
    const originalUrl = req.originalUrl;

    baseRequireAccessToken(req, res, (err) => {
      if (err) {
        if (err.refreshable) {
          const encodedRedirectUrl = encodeURIComponent(originalUrl);
          return res.redirect(`/actions/refresh?redirect_url=${encodedRedirectUrl}`);
        }
        return next(err);
      }
      next();
    });
  };
};

/**
 * 액세스 토큰이 있을 경우 해당 url로 리다이렉트
 * @param {string} redirectUrl
 * @returns {express.RequestHandler}
 */
const checkAccessTokenAndRedirect = (redirectUrl = '/') => {
  return async (req, res, next) => {
    await withTransaction(async (conn) => {
      try {
        const tokenService = new TokenService(req.headers, req.cookies);
        const token = tokenService.getToken('access');

        const authService = new AuthService(conn);
        await authService.verifyAccessToken(token);

        return res.redirect(307, redirectUrl);
      } catch (error) {
        if (error instanceof errors.BaseCustomError) {
          return next();
        }
        else {
          return next(error);
        }
      }
    });
  };
};

/**
 * 리프레시 토큰 요구 미들웨어
 * @param {Object} options
 * @param {boolean} [options.csrf=false] - csrf 검사를 수행할지 여부
 * @param {boolean} [options.checkLogout=false] - 세션 테이블에 세션이 존재하는지 확인
 * @returns {express.RequestHandler}
 */
const requireRefreshToken = (options = {}) => {
  return async (req, res, next) => {
    await withTransaction(async (conn) => {
      try {
        const tokenService = new TokenService(req.headers, req.cookies);
        const token = tokenService.getToken('refresh');

        if (!token) {
          throw ERROR_CODES.REQUIREMENT_CREDENTIALS;
        }

        const authService = new AuthService(conn);
        const decodedToken = await authService.verifyRefreshToken(token, {
          verifyCsrf: options.csrf,
          csrfToken: tokenService.getCsrfToken('refresh'),
          checkActiveSession: options.checkLogout
        });

        req.user = {
          id: decodedToken.sub,
          role: decodedToken.role,
          founder: decodedToken.founder,
          isSuperAdmin: SUPERADMIN_ROLE_IDX === decodedToken.role,
          isAdmin: ADMIN_ROLE_IDX === decodedToken.role,
          isUser: USER_ROLE_IDX === decodedToken.role,
        };

        next();
      } catch (error) {
        next(error);
      }
    });
  };
};

/**
 * @typedef {(req: express.Request, conn: import('mysql2/promise').PoolConnection) => string | Promise<string>} CodeGenerator
 */

/**
 * Simple Token 검증 미들웨어
 * @param {Object} options
 * @param {string} options.name - token name
 * @param {string|CodeGenerator} options.code - verification code
 * @param {boolean} [options.csrf=false] - CSRF 검증 여부
 * @returns {express.RequestHandler}
 */
const requireSimpleToken = (options) => {
  return async (req, res, next) => {
    await withTransaction(async (conn) => {
      try {
        const tokenService = new TokenService(req.headers, req.cookies);
        const token = req.cookies[options.name];

        if (!token) {
          throw ERROR_CODES.REQUIREMENT_CREDENTIALS;
        }

        // code 또는 codeGenerator로부터 실제 코드 얻기
        const verificationCode = typeof options.code === 'function'
          ? await options.code(req, conn)
          : options.code;

        const authService = new AuthService(conn);
        const decoded = await authService.verifySimpleToken(
          token,
          verificationCode,
          options.csrf ? tokenService.getSimpleCsrfToken() : undefined
        );

        // req.simpleToken에 검증된 토큰 정보 저장
        req.simpleToken = {
          name: decoded.name,
          jti: decoded.jti,
          payload: decoded
        };

        next();
      } catch (error) {
        next(error);
      }
    });
  };
};


module.exports = {
  requireAccessToken,
  requireAccessTokenWithRefresh,
  checkAccessTokenAndRedirect,
  requireRefreshToken,
  requireSimpleToken
};