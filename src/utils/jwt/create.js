const config = require('../../../config');
const define = require('./define');
const { compressArray } = require('./utils');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');


/**
 * @typedef {Object} TokenCreateOption
 * @property {string} subject
 * @property {number} role
 * @property {boolean} fresh
 * @property {Array<number>} permissions
 */

/**
 * 
 * @param {define.UsageType} usage 
 * @param {TokenCreateOption} data 
 */
const createToken = async (usage, data) => {
  const useCsrf = usage === "browser" ? true : false;

  const refreshJti = uuidv4();
  const accessJti = uuidv4();
  const refreshCsrf = uuidv4();
  const accessCsrf = uuidv4();
  const payload = {
    founder: refreshJti,
    usage: usage,
  };
  const options = {
    subject: data.subject,
    issuer: config.jwt.issuer,
    notBefore: 0
  };

  const refreshPayload = {
    ...payload,
    type: "refresh",
    parent: refreshJti,
    role: data.role,
  };
  const accessPayload = {
    ...payload,
    type: "access",
    fresh: data.fresh,
  };
  const refreshOptions = {
    ...options,
    jwtid: refreshJti,
    expiresIn: config.jwt.refresh.expire,
  };
  const accessOptions = {
    ...options,
    jwtid: accessJti,
    expiresIn: config.jwt.access.expire,
  };
  if (useCsrf) {
    refreshPayload.csrf = refreshCsrf;
    accessPayload.csrf = accessCsrf;
  }
  const permissionPayload = {
    ajti: accessJti,
    type: "permission",
    role: data.role,
    permissions: compressArray(data.permissions || [])
  };

  const refreshToken = jwt.sign(refreshPayload, config.jwt.refresh.key, refreshOptions);
  const refreshTokenObject = jwt.decode(refreshToken);
  const accessToken = jwt.sign(accessPayload, config.jwt.access.key, accessOptions);
  const accessTokenObject = jwt.decode(accessToken);
  const permissionToken = jwt.sign(permissionPayload, config.jwt.permission.key);

  return {
    subject: options.subject,
    founder: refreshJti,
    refresh: {
      jti: refreshJti,
      token: refreshToken,
      csrf: useCsrf ? refreshCsrf : null,
      expiresAt: new Date(refreshTokenObject.exp * 1000),
    },
    access: {
      jti: accessJti,
      token: accessToken,
      csrf: useCsrf ? accessCsrf : null,
      expiresAt: new Date(accessTokenObject.exp * 1000),
    },
    permission: {
      permissions: data.permissions || [],
      token: permissionToken
    }
  };
};

/**
 * 
 * @param {define.RefreshTokenClaims} oldRefreshToken 
 * @param {boolean} fresh 
 */
const createTokenFromRefreshToken = async (oldRefreshToken, fresh = false, permissions = []) => {
  const useCsrf = oldRefreshToken.usage === "browser" ? true : false;

  const refreshJti = uuidv4();
  const accessJti = uuidv4();
  const refreshCsrf = uuidv4();
  const accessCsrf = uuidv4();
  const payload = {
    founder: oldRefreshToken.founder,
    usage: oldRefreshToken.usage,
  };
  const options = {
    subject: oldRefreshToken.sub,
    issuer: oldRefreshToken.iss,
    notBefore: 0
  };

  const refreshPayload = {
    ...payload,
    type: "refresh",
    parent: oldRefreshToken.jti,
    role: oldRefreshToken.role,
  };
  const accessPayload = {
    ...payload,
    type: "access",
    fresh: fresh,
  };
  const refreshOptions = {
    ...options,
    jwtid: refreshJti,
    expiresIn: config.jwt.refresh.expire,
  };
  const accessOptions = {
    ...options,
    jwtid: accessJti,
    expiresIn: config.jwt.access.expire,
  };
  if (useCsrf) {
    refreshPayload.csrf = refreshCsrf;
    accessPayload.csrf = accessCsrf;
  }
  const permissionPayload = {
    ajti: accessJti,
    type: "permission",
    role: oldRefreshToken.role,
    permissions: compressArray(permissions)
  };

  const refreshToken = jwt.sign(refreshPayload, config.jwt.refresh.key, refreshOptions);
  const refreshTokenObject = jwt.decode(refreshToken);
  const accessToken = jwt.sign(accessPayload, config.jwt.access.key, accessOptions);
  const accessTokenObject = jwt.decode(accessToken);
  const permissionToken = jwt.sign(permissionPayload, config.jwt.permission.key);


  return {
    subject: options.subject,
    founder: oldRefreshToken.founder,
    refresh: {
      jti: refreshJti,
      token: refreshToken,
      csrf: useCsrf ? refreshCsrf : null,
      expiresAt: new Date(refreshTokenObject.exp * 1000),
    },
    access: {
      jti: accessJti,
      token: accessToken,
      csrf: useCsrf ? accessCsrf : null,
      expiresAt: new Date(accessTokenObject.exp * 1000),
    },
    permission: {
      permissions: permissions,
      token: permissionToken
    },
  };
};

module.exports = {
  createToken: createToken,
  createTokenFromRefreshToken: createTokenFromRefreshToken,
};