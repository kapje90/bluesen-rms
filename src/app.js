const config = require('../config');

const express = require('express');
const path = require('path');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const useragent = require('express-useragent');
const helmet = require('helmet');
const slowDown = require('express-slow-down')

const deviceRedirect = require('./middleware/deviceRedirect');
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
app.use(minifyStatic(express.static(path.join(__dirname, '../public'))));
app.use(deviceRedirect);

morgan.token('remote-user', (req, res) => req.user && req.user.id ? req.user.id : '-');
if (config.runEnv === 'development') app.use(morgan('short'));
else if (config.runEnv === 'production') {
  app.use(morgan('combined', {
    skip: function (req, res) { return res.statusCode < 400; }
  }));
}

app.set('views', path.join(__dirname, '../views'));
app.set('view engine', 'ejs');

app.use(slowDown.slowDown({
  windowMs: 60000,
  delayAfter: config.slowDownDelayAfter,
  delayMs: (hits) => hits * 5,
  store: require('./messaging/mqtt/sub/slowDownStore'),
}))
app.use('/', routes);

process.on('SIGINT', () => {
  console.log('Server shutting down...');
  process.exit(0);
});
process.on('SIGTERM', () => {
  console.log('Server shutting down...');
  process.exit(0);
});

module.exports = app;