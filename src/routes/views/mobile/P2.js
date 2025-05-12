const express = require('express');
const router = express.Router();

const { requireAccessTokenWithRefresh } = require('../../../middleware/jwt');
const MobileViewController = require('../../../controllers/views/mobile');

router.get(
  ['/P2/:deviceSrn', '/P2/:deviceSrn/', '/P2/:deviceSrn/index'],
  requireAccessTokenWithRefresh(),
  MobileViewController.list.P2.index
);

router.get(
  '/P2/:deviceSrn/control',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.P2.control
);

router.get(
  '/P2/:deviceSrn/tendency',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.P2.tendency
);

router.get(
  '/P2/:deviceSrn/history',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_HISTORY']
  }),
  MobileViewController.list.P2.history
);

router.get(
  '/P2/:deviceSrn/setting',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_SETTINGS']
  }),
  MobileViewController.list.P2.setting
);

module.exports = router;