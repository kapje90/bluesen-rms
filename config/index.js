require('dotenv').config();
const runEnv = process.env.NODE_ENV || 'production';
const version = process.env.APP_VERSION || '1.0.0';
const port = process.env.APP_PORT || 9449;
const key = process.env.KEY;
const cert = process.env.CERT;
const isSecured = key && cert ? true : false;

const _const = require('./const');
const db = require('./db');
const email = require('./email');
const firebase = require('./firebase');
const jwt = require('./jwt');
const onem2m = require('./onem2m');

const faviconUrl = process.env.FAVICON_URL;
if (!faviconUrl) throw new Error('Please set FAVICON_URL in your environment variables.');

const slowDownDelayAfter = isNaN(process.env.SLOW_DOWN_DELAY_AFTER) ? 100 : parseInt(process.env.SLOW_DOWN_DELAY_AFTER);

/**
 * 개발환경에서만 발생하는 로그
 * @param {...*} args 
 */
const devConsoleLog = (...args) => {
  if (runEnv === 'production') return;

  console.log(...args);
};

module.exports = {
  runEnv,
  version,
  port,
  key,
  cert,
  isSecured,
  const: _const,
  db,
  email,
  firebase,
  jwt,
  onem2m,
  faviconUrl,
  slowDownDelayAfter,
  devConsoleLog,
};