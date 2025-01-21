const config = require('../config');

const express = require('express');
const path = require('path');
const morgan = require('morgan');
const cookieParser = require('cookie-parser');
const useragent = require('express-useragent');
const helmet = require('helmet');

const deviceRedirect = require('./middleware/deviceRedirect');
const { minifyStatic } = require('./middleware/minify');

const routes = require('./routes');

const app = express();

app.set('trust proxy', ['127.0.0.1']);

app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: [
        "'self'", "'unsafe-inline'", "https://www.gstatic.com", "https://dapi.kakao.com", "https://t1.daumcdn.net"
      ],
      scriptSrcAttr: ["'self'", "'unsafe-inline'"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      imgSrc: ["'self'", "data:", "https:"],
      upgradeInsecureRequests: []
    }
  }
}));
app.use(express.urlencoded({ extended: false }));
app.use(cookieParser());
app.use(useragent.express());
app.use(minifyStatic(express.static(path.join(__dirname, '../public'))));
app.use(deviceRedirect);

if (config.runEnv === 'development') {
  app.use(morgan('short'));
}
else if (config.runEnv === 'production') {
  app.use(morgan('combined', {
    skip: function (req, res) { return res.statusCode < 400; }
  }));
}

app.set('views', path.join(__dirname, '../views'));
app.set('view engine', 'ejs');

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