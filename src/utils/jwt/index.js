const create = require('./create');

module.exports = {
  createToken: create.createToken,
  createTokenFromRefreshToken: create.createTokenFromRefreshToken,
  verifyToken: require('./verify'),
  decodedToken: require('jsonwebtoken').decode,
  utils: require('./utils'),
  simple: require('./simple'),
};