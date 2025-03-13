const url = require('url');

const passRegex = new RegExp([
  '^(',
  '\/docs', '|',
  '\/api\/', '|',
  '\/plugins\/', '|',
  '\/actions\/', '|',
  '\/css\/', '|',
  '\/fonts\/', '|',
  '\/images\/', '|',
  '\/js\/', '|',
  '\/favicon.ico', '|',
  '\/firebase-messaging-sw.js', '|',
  '\/json\/', '|',
  '\/privacy-policy\/', '|',
  '\/manuals\/', '|',
  '\/sounds\/',
  ')'
].join(''));

/**
 * 
 * @param {import("express").Request} req 
 * @param {import("express").Response} res 
 * @param {import("express").NextFunction} next 
 * @returns 
 */
const deviceRedirect = (req, res, next) => {
  const COOKIE_NAME = 'preferred_view';
  const COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

  const parsedUrl = url.parse(req.url, true);
  const { pathname, query } = parsedUrl;

  let preferredView = req.cookies[COOKIE_NAME];

  if (query.force === 'mobile' || query.force === 'desktop' || query.force === 'all') {
    preferredView = query.force;
    res.cookie(COOKIE_NAME, preferredView, { maxAge: COOKIE_MAX_AGE, httpOnly: true });
  }

  if (preferredView === 'all') {
    return next();
  }

  if (!preferredView || (preferredView !== 'mobile' && preferredView !== 'desktop')) {
    const secChUaMobile = req.headers['sec-ch-ua-mobile'];

    if (secChUaMobile !== undefined) {
      preferredView = secChUaMobile === '?1' ? 'mobile' : 'desktop';
    }
    else if (req.useragent) {
      preferredView = req.useragent.isMobile ? 'mobile' : 'desktop';
    }
    else {
      preferredView = 'desktop';
      console.warn('디바이스 타입을 감지할 수 없습니다. 기본값으로 desktop을 사용합니다.');
    }
  }

  const isMobilePath = pathname.startsWith('/m/');
  let newPath = pathname;

  if (passRegex.test(pathname)) {
    return next();
  }
  else if (preferredView === 'mobile' && !isMobilePath) {
    newPath = '/m/main';
  }
  else if (preferredView === 'desktop' && isMobilePath) {
    newPath = '/main';
  }
  else {
    return next();
  }

  const newQuery = Object.keys(query)
    .filter(key => key !== 'force')
    .map(key => `${key}=${query[key]}`)
    .join('&');

  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');

  const newUrl = newPath + (newQuery ? `?${newQuery}` : '');
  res.redirect(301, newUrl);
};

module.exports = deviceRedirect;