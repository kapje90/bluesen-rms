
/**
 * @typedef {"access"|"refresh"|"permission"} TokenType
 */

/**
 * @typedef {"browser"|"api"|"webview"} UsageType
 */

/**
 * @typedef {Object} AccessTokenClaims
 * @property {TokenType} type
 * @property {UsageType} usage
 * @property {string} founder
 * @property {string} [csrf]
 * @property {boolean} fresh
 * @property {string} iss
 * @property {string} sub
 * @property {string} [aud]
 * @property {number} exp
 * @property {number} nbf
 * @property {number} iat
 * @property {string} jti
 */

/**
 * @typedef {Object} RefreshTokenClaims
 * @property {TokenType} type
 * @property {UsageType} usage
 * @property {number} role
 * @property {string} founder
 * @property {string} parent
 * @property {string} [csrf]
 * @property {string} iss
 * @property {number} sub
 * @property {string} [aud]
 * @property {number} exp
 * @property {number} nbf
 * @property {number} iat
 * @property {string} jti
 */

/**
 * @typedef {Object} PermissionTokenClaims
 * @property {string} ajti
 * @property {TokenType} type
 * @property {number} role
 * @property {string} permissions
 */

module.exports = {
    /**
     * @type {TokenType}
     */
    TokenType: null,
    /**
     * @type {UsageType}
     */
    UsageType: null,
    /**
     * @type {AccessTokenClaims}
     */
    AccessTokenClaims: null,
    /**
     * @type {RefreshTokenClaims}
     */
    RefreshTokenClaims: null,
    /**
     * @type {PermissionTokenClaims}
     */
    PermissionTokenClaims: null,
  };