const express = require('express');
const router = express.Router();

const MobileViewController = require('../../../controllers/views/mobile')

const {
  requireAccessTokenWithRefresh,
  checkAccessTokenAndRedirect,
} = require('../../../middleware/jwt');

router.get('/login',
  checkAccessTokenAndRedirect('/m/main'),
  async (req, res) => {
    res.render('pages/mobile/login');
  }
);


router.get(['/', '/main'],
  requireAccessTokenWithRefresh(),
  MobileViewController.main
);

// 이 형식으로 다른 장치 리스트를 표시
router.get('/list/ADS',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ListByADS
);
router.get('/list/SWF',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ListBySWF
);
router.get('/list/UCX',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ListByUCX
);
router.get('/list/P2',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ListByP2
);
router.get('/list/P3',
  requireAccessTokenWithRefresh(),
  MobileViewController.list.ListByP3
);
router.use('/list', require('./device'));

router.get('/map',
  requireAccessTokenWithRefresh(),
  MobileViewController.map
);

router.get('/alarm',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_MONITORING']
  }),
  MobileViewController.alarm
);

router.get('/history',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_HISTORY']
  }),
  MobileViewController.history.filter
);
router.get('/history/result',
  requireAccessTokenWithRefresh({
    permissions: ['ALARM_HISTORY']
  }),
  MobileViewController.history.result
);

router.get('/logout',
  async (req, res) => {
    res.render('pages/mobile/logout');
  }
);

module.exports = router;