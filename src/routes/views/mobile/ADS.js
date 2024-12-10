const express = require('express');
const router = express.Router();

const { requireAccessTokenWithRefresh } = require('../../../middleware/jwt');
const MobileViewController = require('../../../controllers/views/mobile');

router.get(
  ['/ADS/:deviceSrn', '/ADS/:deviceSrn/', '/ADS/:deviceSrn/index'],
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ADS.index
);

router.get(
  '/ADS/:deviceSrn/pipeline',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ADS.pipeline
);

router.get(
  '/ADS/:deviceSrn/control',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ADS.control
);

router.get(
  '/ADS/:deviceSrn/tendency',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ADS.tendency
);

router.get(
  '/ADS/:deviceSrn/history',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_HISTORY']
  }),
  MobileViewController.list.ADS.history
);

router.get(
  '/ADS/:deviceSrn/setting',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_SETTINGS']
  }),
  MobileViewController.list.ADS.setting
);

module.exports = router;