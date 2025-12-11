const express = require('express');
const router = express.Router();

const { requireAccessTokenWithRefresh } = require('../../../middleware/jwt');
const MobileViewController = require('../../../controllers/views/mobile');

router.get(
  ['/SWF/:deviceSrn', '/SWF/:deviceSrn/', '/SWF/:deviceSrn/index'],
  requireAccessTokenWithRefresh(),
  MobileViewController.list.SWF.index
);

router.get(
  '/SWF/:deviceSrn/pipeline',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.SWF.pipeline
);

router.get(
  '/SWF/:deviceSrn/control',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.SWF.control
);

router.get(
  '/SWF/:deviceSrn/tendency',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.SWF.tendency
);

router.get(
  '/SWF/:deviceSrn/history',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_HISTORY']
  }),
  MobileViewController.list.SWF.history
);

router.get(
  '/SWF/:deviceSrn/setting',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_SETTINGS']
  }),
  MobileViewController.list.SWF.setting
);

module.exports = router;