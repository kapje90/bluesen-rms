const express = require('express');
const router = express.Router();

const config = require('../../../config');
const actionsRouter = require('./actions');
const mobileRouter = require('./mobile');
const { minifyHtml } = require('../../middleware/minify');
const {
  requireAccessTokenWithRefresh,
  checkAccessTokenAndRedirect,
} = require('../../middleware/jwt');

const DesktopViewController = require('../../controllers/views/desktop');

router.use(minifyHtml);
router.use('/actions', actionsRouter);
router.use('/m', mobileRouter);


router.get(
  '/login',
  checkAccessTokenAndRedirect('/main'),
  async (req, res) => {
    res.render('pages/desktop/login');
  },
);

if (config.runEnv === 'development') { // 아직 개발중
  router.get(
    '/find-idpw',
    checkAccessTokenAndRedirect('/main'),
    async (req, res) => {
      res.render('pages/desktop/find-idpw');
    },
  );
}

router.get(['/', '/main'],
  requireAccessTokenWithRefresh({
    checkRole: "USER",
  }),
  DesktopViewController.main
);

router.get('/list/ADS/:deviceSrn',
  requireAccessTokenWithRefresh({
    checkRole: "USER",
  }),
  DesktopViewController.list.ADS
);

router.get('/list/SWF/:deviceSrn',
  requireAccessTokenWithRefresh({
    checkRole: "USER",
  }),
  DesktopViewController.list.SWF
);

router.get('/list/UCX/:deviceSrn',
  requireAccessTokenWithRefresh({
    checkRole: "USER",
  }),
  DesktopViewController.list.UCX
);

router.get('/monitoring',
  requireAccessTokenWithRefresh({
    checkRole: 'SUPER_ADMIN'
  }),
  async (req, res) => {
    res.render('pages/desktop/monitoring');
  }
);

router.get('/logger',
  requireAccessTokenWithRefresh({
    checkRole: 'SUPER_ADMIN'
  }),
  async (req, res) => {
    res.render('pages/desktop/logger');
  }
);

router.get(
  '/alarm',
  requireAccessTokenWithRefresh({
    checkRole: "USER",
    permissions: ["ALARM_MONITORING"],
  }),
  DesktopViewController.alarm
);

router.get(
  '/history',
  requireAccessTokenWithRefresh({
    checkRole: "USER",
    permissions: ["ALARM_HISTORY"],
  }),
  DesktopViewController.history
);


router.get(
  '/device',
  requireAccessTokenWithRefresh({
    checkRole: "ADMIN",
    permissions: ["DEVICE_MANAGEMENT"],
  }),
  DesktopViewController.device
);


router.get(
  '/user',
  requireAccessTokenWithRefresh({
    checkRole: "ADMIN",
    permissions: ["USER_MANAGEMENT"],
  }),
  DesktopViewController.user
);

router.get(
  '/auth/certified/:token',
  // requireAccessTokenWithRefresh({
  //   checkRole: "ADMIN",
  //   permissions: ["USER_MANAGEMENT"],
  // }),
  DesktopViewController.auth.certified
);

router.get(
  '/auth/reset-password/:token',
  // requireAccessTokenWithRefresh({
  //   checkRole: "ADMIN",
  //   permissions: ["USER_MANAGEMENT"],
  // }),
  DesktopViewController.auth.resetAuth
);

router.get(
  '/privacy-policy/:version',
  DesktopViewController.privacyPolicy
);

if (config.runEnv === 'development') { // 임시여서 개발환경에서만 보이도록
  router.get(
    '/licenses',
    DesktopViewController.licenses
  );
}

module.exports = router;