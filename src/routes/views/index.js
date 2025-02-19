const express = require('express');
const router = express.Router();

const actionsRouter = require('./actions');
const mobileRouter = require('./mobile');
const { minifyHtml } = require('../../middleware/minify');
const {
  requireAccessTokenWithRefresh,
  checkAccessTokenAndRedirect,
} = require('../../middleware/jwt');

const DesktopViewController = require('../../controllers/views/desktop')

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

router.get(['/', '/main'],
  requireAccessTokenWithRefresh({
    checkRole: "ADMIN",
  }),
  DesktopViewController.main
);

router.get('/list/ADS/:deviceSrn',
  requireAccessTokenWithRefresh({
    checkRole: "ADMIN",
  }),
  DesktopViewController.list.ADS
);

router.get('/monitoring',
  requireAccessTokenWithRefresh({
    checkRole: 'SUPER_ADMIN'
  }),
  async (req, res) => {
    res.render('pages/desktop/monitoring');
  }
);

router.get(
  '/alarm',
  requireAccessTokenWithRefresh({
    checkRole: "ADMIN",
    permissions: ["ALARM_MONITORING"],
  }),
  DesktopViewController.alarm
);

router.get(
  '/history',
  requireAccessTokenWithRefresh({
    checkRole: "ADMIN",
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
  '/privacy-policy/:version',
  DesktopViewController.privacyPolicy
);

router.get(
  '/licenses',
  DesktopViewController.licenses
);

module.exports = router;