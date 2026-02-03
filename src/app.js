const config = require('../config');

const express = require('express');
const path = require('path');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const useragent = require('express-useragent');
const helmet = require('helmet');
const slowDown = require('express-slow-down');
const winston = require('winston');
const deviceRedirect = require('./middleware/deviceRedirect');
const latestManual = require('./middleware/latestManual');
const { minifyStatic } = require('./middleware/minify');

const routes = require('./routes');

const app = express();

app.set('trust proxy', [
  'loopback',        // localhost (127.0.0.1, ::1)
  '10.0.0.0/8',      // IPv4 내부
  '172.16.0.0/12',   // IPv4 내부
  '192.168.0.0/16',  // IPv4 내부
  'fe80::/10',       // IPv6 링크 로컬
  'fc00::/7'         // IPv6 고유 로컬
]);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://www.gstatic.com",
        "https://dapi.kakao.com",
        "https://t1.daumcdn.net",
        "https://firebaseinstallations.googleapis.com",
        "https://cdnjs.cloudflare.com/ajax/libs/Chart.js/3.9.1/chart.min.js",
      ],
      connectSrc: [
        "'self'",
        "https://firebaseinstallations.googleapis.com",
        "https://*.googleapis.com",
        "https://firebase-settings.crashlytics.com",
        "https://firebase.googleapis.com",
        "https://firebaseinstallations.googleapis.com"
      ],
      scriptSrcAttr: ["'self'", "'unsafe-inline'"],
      frameSrc: ["'self'", "https://*.firebaseapp.com"],
      workerSrc: ["'self'", "blob:"],
      childSrc: ["'self'", "blob:"],
      imgSrc: ["'self'", "data:", "https:", "blob:"],
      fontSrc: ["'self'", "data:", "https:"],
      styleSrc: [
        "'self'",
        "'unsafe-inline'",
        "https://fonts.googleapis.com",
        "https://cdnjs.cloudflare.com/ajax/libs/tailwindcss/2.2.19/tailwind.min.css"
      ],
      upgradeInsecureRequests: []
    },
  }
}));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(useragent.express());

// Static 파일 캐시 제어 미들웨어
app.use((req, res, next) => {
  // 개발 환경에서는 모든 요청에 대해 캐시 비활성화
  if (config.runEnv === 'development') {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    res.setHeader('ETag', '');
    res.removeHeader('Last-Modified');
  } else {
    // 프로덕션: HTML, EJS 렌더링된 페이지는 캐시 비활성화
    if (req.path === '/' || req.path.startsWith('/main') || req.path.startsWith('/device') || req.path.startsWith('/list') || req.path.startsWith('/m/')) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Expires', '0');
    }
  }
  next();
});

app.use(minifyStatic(express.static(path.join(__dirname, '../public'), {
  // Static 파일 캐시 설정
  maxAge: config.runEnv === 'development' ? 0 : '1d',
  etag: config.runEnv !== 'development', // 개발 환경에서는 etag 비활성화
  lastModified: config.runEnv !== 'development' // 개발 환경에서는 lastModified 비활성화
})));
app.use('/manuals/latest', latestManual);
app.use(deviceRedirect);

const logger = require('../logger');

if (config.runEnv === 'development') {
  logger.add(new winston.transports.Console({
    format: winston.format.combine(
      winston.format.colorize(),
      winston.format.simple()
    )
  }));
}

morgan.token('remote-user', (req, res) => req.user && req.user.id ? req.user.id : '-');
app.use(morgan('combined', {
  stream: {
    write: (message) => logger.info(message.trim())
  },
  skip: (req, res) => config.runEnv === 'production' && res.statusCode < 400
}));

app.set('views', path.join(__dirname, '../views'));
app.set('view engine', 'ejs');
// EJS 템플릿 캐시 비활성화 (개발 중 변경사항 즉시 반영)
app.set('view cache', false);

app.use(slowDown.slowDown({
  windowMs: 60000,
  delayAfter: config.SLOW_DOWN_DELAY_AFTER,
  delayMs: (hits) => hits * 5,
  store: require('./messaging/mqtt/sub/slowDownStore'),
  // onLimitReached: (req) => {
  //   logger.warn('Rate limit reached:', {
  //     ip: req.ip,
  //     user: req.user?.id,
  //     path: req.path
  //   });
  // },
}));
app.use('/', routes);

process.on('SIGINT', () => {
  logger.info('Server shutting down...');
  process.exit(0);
});
process.on('SIGTERM', () => {
  logger.info('Server shutting down...');
  process.exit(0);
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', {
    error: error.message,
    stack: error.stack
  });
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection:', {
    reason,
    promise
  });
});

module.exports = app;