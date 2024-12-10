const jwtDefine = require('../../utils/jwt/define');
const errors = require('../../utils/response/errors');

const ERROR_CODES = {
  UNEXPECTED_USAGE: new errors.InternalServerError(
    "ERR_SRV_TOKEN_001", "Unexpected 'auth-delivery-method' error"
  ),
};

class TokenService {
  static USAGE_TYPE_LIST = ["browser", "api", "webview"];
  static USAGE_HEADER_NAME = "auth-delivery-method";
  static JWT_HEADER_NAME = "authorization";
  static JWT_CSRF_HEADER_NAME = "x-csrf-token";
  static PERMISSION_TOKEN_HEADER_NAME = 'x-permission-token';

  static ACCESS_TOKEN_COOKIE_NAME = 'access_token';
  static CSRF_ACCESS_TOKEN_COOKIE_NAME = 'csrf_access_token';
  static REFRESH_TOKEN_COOKIE_NAME = 'refresh_token';
  static CSRF_REFRESH_TOKEN_COOKIE_NAME = 'csrf_refresh_token';
  static PERMISSION_TOKEN_COOKIE_NAME = 'permission_token';

  static COMMON_COOKIE_OPTION = {
    httpOnly: true,
    sameSite: 'strict'
  };
  static COMMON_ACCESS_COOKIE_OPTION = {
    httpOnly: true,
    sameSite: 'strict',
    path: '/',
  };
  static COMMON_REFRESH_COOKIE_OPTION = {
    httpOnly: true,
    sameSite: 'strict',
    path: '/api/auth',
  };

  /**
   * @param {import("http").IncomingHttpHeaders} headers 
   * @param {Object} cookies
   * @param {import("express").Response} res
   */
  constructor(headers, cookies, res) {
    this.headers = headers;
    this.cookies = cookies;
    this.res = res;
  }

  /**
   * 
   * @param {jwtDefine.TokenType} tokenType 
   */
  getCookieName(tokenType) {
    if (tokenType === "access") return TokenService.ACCESS_TOKEN_COOKIE_NAME;
    else if (tokenType === "refresh") return TokenService.REFRESH_TOKEN_COOKIE_NAME;
    else if (tokenType === "permission") return TokenService.PERMISSION_TOKEN_COOKIE_NAME;
  }

  /**
   * 
   * @returns {jwtDefine.UsageType}
   */
  getUsageType() {
    const usageType = this.headers[TokenService.USAGE_HEADER_NAME] || 'browser';
    if (!TokenService.USAGE_TYPE_LIST.includes(usageType)) {
      throw ERROR_CODES.UNEXPECTED_USAGE;
    }
    return usageType;
  }

  /**
   * 
   * @param {jwtDefine.TokenType} tokenType 
   * @returns {string|undefined}
   */
  getToken(tokenType) {
    const usageType = this.getUsageType();
    if (usageType === 'browser' || usageType === 'webview') {
      return this.cookies[this.getCookieName(tokenType)];
    } else {
      if (tokenType === "permission") {
        return this.headers[TokenService.PERMISSION_TOKEN_HEADER_NAME];
      }
      else {
        const authHeader = this.headers[TokenService.JWT_HEADER_NAME];
        return authHeader ? authHeader.split(' ')[1] : null;
      }
    }
  }

  /**
   * 
   * @returns {string|undefined}
   */
  getCsrfToken() {
    return this.headers[TokenService.JWT_CSRF_HEADER_NAME];
  }

  /**
   * @param {Object} tokens
   * @param {string} tokens.subject
   * @param {string} tokens.founder
   * @param {Object} tokens.refresh
   * @param {string} tokens.refresh.jti
   * @param {string} tokens.refresh.token
   * @param {string|null} tokens.refresh.csrf
   * @param {Date} tokens.refresh.expiresAt
   * @param {Object} tokens.access
   * @param {string} tokens.access.jti
   * @param {string} tokens.access.token
   * @param {string|null} tokens.access.csrf
   * @param {Date} tokens.access.expiresAt
   * @param {Object} tokens.permission
   * @param {Array<number>} tokens.permission.permissions
   * @param {string} tokens.permission.token
   */
  setJwtTokens(tokens) {
    const accessOption = {
      ...TokenService.COMMON_ACCESS_COOKIE_OPTION,
      // expires: new Date(tokens.access.expiresAt.setMinutes(tokens.access.expiresAt.getMinutes() + 5)),
      expires: tokens.access.expiresAt,
    };
    const accessCsrfOption = {
      ...accessOption,
      httpOnly: false,
    };
    const refreshOption = {
      ...TokenService.COMMON_REFRESH_COOKIE_OPTION,
      expires: tokens.refresh.expiresAt,
    };
    const refreshCsrfOption = {
      ...refreshOption,
      path: '/',
      httpOnly: false,
    };

    this.res.cookie(TokenService.ACCESS_TOKEN_COOKIE_NAME, tokens.access.token, accessOption);
    this.res.cookie(TokenService.CSRF_ACCESS_TOKEN_COOKIE_NAME, tokens.access.csrf, accessCsrfOption);
    this.res.cookie(TokenService.REFRESH_TOKEN_COOKIE_NAME, tokens.refresh.token, refreshOption);
    this.res.cookie(TokenService.CSRF_REFRESH_TOKEN_COOKIE_NAME, tokens.refresh.csrf, refreshCsrfOption);
    this.res.cookie(TokenService.PERMISSION_TOKEN_COOKIE_NAME, tokens.permission.token, TokenService.COMMON_COOKIE_OPTION)
  }

  clearJwtTokens() {
    this.res.clearCookie(TokenService.ACCESS_TOKEN_COOKIE_NAME, TokenService.COMMON_ACCESS_COOKIE_OPTION);
    this.res.clearCookie(TokenService.CSRF_ACCESS_TOKEN_COOKIE_NAME, TokenService.COMMON_ACCESS_COOKIE_OPTION);
    this.res.clearCookie(TokenService.REFRESH_TOKEN_COOKIE_NAME, TokenService.COMMON_REFRESH_COOKIE_OPTION);
    this.res.clearCookie(TokenService.CSRF_REFRESH_TOKEN_COOKIE_NAME, TokenService.COMMON_ACCESS_COOKIE_OPTION);
    this.res.clearCookie(TokenService.PERMISSION_TOKEN_COOKIE_NAME, TokenService.COMMON_COOKIE_OPTION)
  }
}

module.exports = TokenService;