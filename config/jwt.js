const refreshSecretKey = (
  process.env.JWT_REFRESH_SECRET_KEY ||
  process.env.JWT_ACCESS_SECRET_KEY ||
  process.env.JWT_PERMISSION_SECRET_KEY
);

if (!refreshSecretKey) {
  throw new Error('Please set JWT_REFRESH_SECRET_KEY in your environment variables.');
}

// 키 생성 방법
// const crypto = require('crypto');
// const secretKey = crypto.randomBytes(64).toString('hex');
// console.log(secretKey);

const issuer = process.env.JWT_ISSUER || 'brighten.co.kr';
const accessExpire = process.env.JWT_ACCESS_EXPIRE_DELTA || '15m';
const refreshExpire = process.env.JWT_REFRESH_EXPIRE_DELTA || '7d';

module.exports = {
  issuer: issuer,
  access: {
    key: process.env.JWT_ACCESS_SECRET_KEY || refreshSecretKey,
    expire: accessExpire,
  },
  refresh: {
    key: refreshSecretKey,
    expire: refreshExpire,
  },
  permission: {
    key: process.env.JWT_PERMISSION_SECRET_KEY || refreshSecretKey,
  }
};