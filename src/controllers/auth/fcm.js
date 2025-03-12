const { wrapAsyncDBController } = require('../../middleware/asyncWrapper');

const FCMService = require('../../core/service/fcm');

const SUCCESS_CODES = {
  GET_FCM_INFO: 'CTR_AUTH_FCM_001',
  REGIST_FCM_TKN: 'CTR_AUTH_FCM_002',
  UPDATE_FCM_TKN: 'CTR_AUTH_FCM_003',
  UPDATE_FCM: 'CTR_AUTH_FCM_004',
};

const getFCM = wrapAsyncDBController(async (req, res) => {
  const fcmService = new FCMService(req.dbConn);
  const data = await fcmService.tokenInfo(req.user.founder);
  res.success(
    SUCCESS_CODES.GET_FCM_INFO,
    data
  );
}, false);

const postFCM = wrapAsyncDBController(async (req, res) => {
  const body = req.body;
  const fcmService = new FCMService(req.dbConn);
  const info = Object.assign((req.useragent || {}), { ip: req.ip });

  const result = await fcmService.initRegistToken(req.user.founder, body.token, info);

  res.success(
    SUCCESS_CODES.REGIST_FCM_TKN,
    result,
  );
}, false);

const putFCM = wrapAsyncDBController(async (req, res) => {
  const body = req.body;
  const fcmService = new FCMService(req.dbConn);
  const info = Object.assign((req.useragent || {}), { ip: req.ip });

  const result = await fcmService.registToken(req.user.founder, body.token, info);

  res.success(
    SUCCESS_CODES.UPDATE_FCM_TKN,
    result,
  );
}, false);

const patchFCM = wrapAsyncDBController(async (req, res) => {
  const body = req.body;
  const fcmService = new FCMService(req.dbConn);
  const info = Object.assign((req.useragent || {}), { ip: req.ip });

  const result = await fcmService.updateFCMInfo(
    req.user.founder,
    info,
    body.token,
    body.useNoti
  );

  res.success(
    SUCCESS_CODES.UPDATE_FCM,
    result
  );
}, false);

module.exports = {
  getFCM,
  postFCM,
  putFCM,
  patchFCM,
  FCM_SUCCESS_CODES: SUCCESS_CODES,
};