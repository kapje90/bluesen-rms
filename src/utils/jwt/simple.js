const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const { v4: uuidv4 } = require('uuid');

const config = require('../../../config')

/**
 * @typedef {Object} SimpleTokenCreateOption
 * @property {string} name
 * @property {string} code
 * @property {number} expiresIn
 * @property {Object} [payload]
 */

/**
 * 
 * @param {SimpleTokenCreateOption} options
 * @returns {Object}
 */
const createSimpleToken = (options) => {
  const jti = uuidv4();
  const csrfToken = uuidv4();
  
  const codeHash = crypto
    .createHash('sha256')
    .update(options.code)
    .digest('hex');

  const payload = {
    type: 'simple_access',
    name: options.name,
    code_hash: codeHash,
    csrf: csrfToken,
    ...options.payload
  };

  const jwtOptions = {
    jwtid: jti,
    expiresIn: options.expiresIn,
    issuer: config.jwt.issuer,
    notBefore: 0
  };

  const token = jwt.sign(payload, config.jwt.access.key, jwtOptions);
  const tokenObject = jwt.decode(token);

  return {
    name: options.name,
    token,
    csrf_token: csrfToken,
    cookie_names: {
      jwt: options.name,
      csrf: `${options.name}_csrf_token`
    },
    expiresAt: new Date(tokenObject.exp * 1000)
  };
};

const verify = (token) => {
  return jwt.verify(token, config.jwt.access.key)
}

module.exports = {
  createSimpleToken,
  verify,
};