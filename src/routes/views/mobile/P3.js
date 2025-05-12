const express = require('express');
const router = express.Router();

const { requireAccessTokenWithRefresh } = require('../../../middleware/jwt');
const MobileViewController = require('../../../controllers/views/mobile');

router.get(
  ['/P3/:deviceSrn', '/P3/:deviceSrn/', '/P3/:deviceSrn/index'],
  requireAccessTokenWithRefresh(),
  MobileViewController.list.P3.index
);

router.get(
  '/P3/:deviceSrn/control',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.P3.control
);

router.get(
  '/P3/:deviceSrn/tendency',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.P3.tendency
);

router.get(
  '/P3/:deviceSrn/history',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_HISTORY']
  }),
  MobileViewController.list.P3.history
);

router.get(
  '/P3/:deviceSrn/setting',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_SETTINGS']
  }),
  MobileViewController.list.P3.setting
);

module.exports = router;