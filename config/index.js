require('dotenv').config();

const runEnv = process.env.NODE_ENV || 'production';
const version = '1.1.19'; // 웹 변경 이력
const dbVersion = '1.3'; // 웹 버전에 따른 필요 db 버전
const port = isNaN(process.env.APP_PORT) ? 9449 : parseInt(process.env.APP_PORT);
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
const KAKAO_MAP_API_KEY = process.env.KAKAO_MAP_API_KEY;
if (!KAKAO_MAP_API_KEY) throw new Error('Please set KAKAO_MAP_API_KEY in your environment variables.');

const SLOW_DOWN_DELAY_AFTER = isNaN(process.env.SLOW_DOWN_DELAY_AFTER) ? 100 : parseInt(process.env.SLOW_DOWN_DELAY_AFTER);
const MAX_MEMORY_RESTART_MEGA_BYTE = isNaN(process.env.MAX_MEMORY_RESTART_MEGA_BYTE) ? 500 : parseInt(process.env.MAX_MEMORY_RESTART_MEGA_BYTE);
const SYNC_SERVER_KILL_TIMEOUT = isNaN(process.env.SYNC_SERVER_KILL_TIMEOUT) ? 30000 : parseInt(process.env.SYNC_SERVER_KILL_TIMEOUT);
const SYNC_SERVER_DUPLICATED_TTL = isNaN(process.env.SYNC_SERVER_DUPLICATED_TTL) ? 20 : parseInt(process.env.SYNC_SERVER_DUPLICATED_TTL);
const SYNC_SERVER_DUPLICATED_CLEAN_PERIOD = isNaN(process.env.SYNC_SERVER_DUPLICATED_CLEAN_PERIOD) ? 120 : parseInt(process.env.SYNC_SERVER_DUPLICATED_CLEAN_PERIOD);
const SYNC_SERVER_MAX_MEMORY_RESTART_MEGA_BYTE = isNaN(process.env.SYNC_SERVER_MAX_MEMORY_RESTART_MEGA_BYTE) ? 500 : parseInt(process.env.SYNC_SERVER_MAX_MEMORY_RESTART_MEGA_BYTE);
const ALARM_CHECK_NOTIFICATION_INTERVAL_MS = isNaN(process.env.ALARM_CHECK_NOTIFICATION_INTERVAL_MS) ? 60000 : parseInt(process.env.ALARM_CHECK_NOTIFICATION_INTERVAL_MS);
const LAST_MUNUAL_FILE_NAME = process.env.LAST_MUNUAL_FILE_NAM ? process.env.LAST_MUNUAL_FILE_NAM : "블루센원격관리시스템매뉴얼_v2.pdf";

module.exports = {
  runEnv,
  version,
  dbVersion,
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
  SLOW_DOWN_DELAY_AFTER,
  SYNC_SERVER_KILL_TIMEOUT,
  SYNC_SERVER_DUPLICATED_TTL,
  SYNC_SERVER_DUPLICATED_CLEAN_PERIOD,
  MAX_MEMORY_RESTART_MEGA_BYTE,
  SYNC_SERVER_MAX_MEMORY_RESTART_MEGA_BYTE,
  ALARM_CHECK_NOTIFICATION_INTERVAL_MS,
  LAST_MUNUAL_FILE_NAME,
  KAKAO_MAP_API_KEY,
};