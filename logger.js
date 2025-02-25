const config = require('./config');

const util = require('util');
const winston = require('winston');
const DailyRotateFile = require('winston-daily-rotate-file');

const logger = winston.createLogger({
  level: config.runEnv === 'development' ? 'debug' : 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  transports: [
    new DailyRotateFile({
      filename: 'logs/error-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      level: 'error',
      maxFiles: '30d',
      maxSize: '100m'
    }),
    new DailyRotateFile({
      filename: 'logs/app-%DATE%.log',
      datePattern: 'YYYY-MM-DD',
      maxFiles: '30d',
      maxSize: '100m'
    })
  ]
});

const wrapLoggerMethod = (method) => {
  return (...args) => {
    if (args.length === 1 && typeof args[0] === 'object') {
      method(args[0]);
    } else {
      method(util.format(...args));
    }
  };
};

logger.info = wrapLoggerMethod(logger.info);
logger.error = wrapLoggerMethod(logger.error);
logger.debug = wrapLoggerMethod(logger.debug);
logger.warn = wrapLoggerMethod(logger.warn);

module.exports = logger;