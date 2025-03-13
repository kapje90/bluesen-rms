const url = require('url');

const passRegex = new RegExp([
  '^(',
  '\/docs', '|',
  '\/api\/', '|',
  '\/plugins\/', '|',
  '\/actions\/', '|',
  '\/m\/', '|',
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

  if (preferredView === 'all' || !req.useragent) {
    return next();
  }

  if (!preferredView || (preferredView !== 'mobile' && preferredView !== 'desktop')) {
    preferredView = req.useragent.isMobile ? 'mobile' : 'desktop';
  }

  const isMobilePath = pathname.startsWith('/m/');
  let newPath = pathname;

  if (passRegex.test(pathname)) {
    return next();
  }
  else if (preferredView === 'mobile' && !isMobilePath) {
    // newPath = '/m' + pathname;
    newPath = '/m/main';
  }
  else if (preferredView === 'desktop' && isMobilePath) {
    // newPath = pathname.substring(2);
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