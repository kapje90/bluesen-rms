const config = require('../../../config');
const define = require('./define');
const utils = require('./utils');
const jwt = require('jsonwebtoken');

/**
 * 
 * @param {define.TokenType} type 
 */
const getSecretKey = (type) => {
  if (type === "access") return config.jwt.access.key;
  else if (type === "refresh") return config.jwt.refresh.key;
  else if (type === "permission") return config.jwt.permission.key;
};

/**
 * 
 * @param {define.TokenType} type 
 * @param {string} token 
 * @returns {Promise<define.AccessTokenClaims|define.RefreshTokenClaims|define.PermissionTokenClaims>}
 */
const verifyToken = async (type, token) => {
  const secretKey = getSecretKey(type);
  return await new Promise((resolve, reject) => {
    jwt.verify(token, secretKey, (err, decoded) => {
      if (err) reject(err);

      resolve(decoded);
    });
  });
};

module.exports = verifyToken;