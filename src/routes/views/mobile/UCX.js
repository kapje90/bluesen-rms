const express = require('express');
const router = express.Router();

const { requireAccessTokenWithRefresh } = require('../../../middleware/jwt');
const MobileViewController = require('../../../controllers/views/mobile');

router.get(
  ['/UCX/:deviceSrn', '/UCX/:deviceSrn/', '/UCX/:deviceSrn/index'],
  requireAccessTokenWithRefresh(),
  MobileViewController.list.UCX.index
);

// router.get(
//   '/UCX/:deviceSrn/control',
//   requireAccessTokenWithRefresh(),
//   MobileViewController.list.UCX.control
// );

router.get(
  '/UCX/:deviceSrn/tendency',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.UCX.tendency
);

router.get(
  '/UCX/:deviceSrn/history',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_HISTORY']
  }),
  MobileViewController.list.UCX.history
);

router.get(
  '/UCX/:deviceSrn/setting',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_SETTINGS']
  }),
  MobileViewController.list.UCX.setting
);

module.exports = router;