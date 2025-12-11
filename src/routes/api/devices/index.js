const express = require('express');
const router = express.Router();

const DeviceDTO = require('./dto');

const { validateSchema } = require('../../../middleware/validate');
const { requireAccessToken } = require('../../../middleware/jwt');
const DevicesControllers = require('../../../controllers/devices');

const ADSRouter = require('./ADS')
const SWFRouter = require('./SWF')
const UCXRouter = require('./UCX')

const deviceControlMiddleware = requireAccessToken({
  permissions: ['DEVICE_MANAGEMENT']
});
const csrfDeviceControlMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['DEVICE_MANAGEMENT']
});


router.get(
  '',
  deviceControlMiddleware,
  validateSchema(DeviceDTO.manage.DevicesRequestDTO),
  DevicesControllers.getDevices
); // 모든 장치 목록
router.post(
  '/bulk',
  csrfDeviceControlMiddleware,
  validateSchema(DeviceDTO.manage.DevicesCreateByFileRequestDTO),
  DevicesControllers.createDevicesByFile
); // 장치 일괄 등록


router.use(ADSRouter);
router.use(SWFRouter);
router.use(UCXRouter);


router.route('/history/alarm')
  .get(
    requireAccessToken({ permissions: ['ALARM_HISTORY', 'ALARM_MONITORING'] }),
    validateSchema(DeviceDTO.history.DevicesHistoryRequestDTO),
    DevicesControllers.history.findHistory
  );

router.delete(
  '/history/alarm/count',
  requireAccessToken({ permissions: ['ALARM_SETTINGS', 'ALARM_MONITORING'] }),
  validateSchema(DeviceDTO.history.DevicesResetAlarmCountRequestDTO),
  DevicesControllers.history.resetAlarmCount
);

module.exports = router;