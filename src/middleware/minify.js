const express = require('express');
const expressMinifyHtml = require('express-minify-html');
const expressMinify = require('express-minify');

const { file } = require('../../config/firebase');

const minifyHtml = expressMinifyHtml({
  override: true,
  exception_url: false,
  htmlMinifier: {
    removeComments: true,
    collapseWhitespace: true,
    collapseBooleanAttributes: true,
    removeAttributeQuotes: true,
    removeEmptyAttributes: true,
    minifyCSS: true,
    minifyJS: (text, inline) => require('uglify-js').minify(text).code,
  }
});

/**
 * 
 * @param {express.Request} req 
 * @param {express.Response} res 
 * @param {express.NextFunction} next 
 */
const _replaceConfig = async (req, res, next) => {
  try {
    if (req.path === '/firebase-messaging-sw.js') {
      return res.type('js').send(await file.firebase_messaging_sw_js);
    }
    else if (req.path === '/js/common/firebase.mjs') {
      return res.type('js').send(await  file.js_common_firebase_mjs);
    }
    return next();
  } catch (err) {
    next(err);
  }
};

/**
 * 
 * @param {express.RequestHandler} static 
 */
const minifyStatic = (static) => {
  const router = express.Router();
  router.use((req, res, next) => {
    if (req.url.startsWith('/plugins/')) {
      res.minifyOptions = res.minifyOptions || {};
      res.minifyOptions.js = { mangle: true };
      res.minifyOptions.minify = false;
    }
    next();
  });

  router.use(expressMinify());
  router.use(_replaceConfig);
  router.use(static);
  return router;
};

module.exports = {
  minifyHtml,
  minifyStatic
};