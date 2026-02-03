const express = require('express');
const router = express.Router();

const SWFDeviceDTO = require('./dto');

const { validateSchema } = require('../../../../middleware/validate');
const { requireAccessToken } = require('../../../../middleware/jwt');
const DevicesControllers = require('../../../../controllers/devices');

const csrfAlarmSettingMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['ALARM_SETTINGS']
});
const csrfAlarmMonitoringMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['ALARM_MONITORING']
});
const csrfSensorCleaningMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['SENSOR_CLEANING']
});
const csrfValveControlMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['VALVE_CONTROL']
});
const csrfDeviceControlMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['DEVICE_MANAGEMENT']
});
const csrfForceSettingMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['FORCE_SETTINGS']
});

const deviceControlMiddleware = requireAccessToken({
  permissions: ['DEVICE_MANAGEMENT']
});


router.route('/SWF')
  .post(
    csrfDeviceControlMiddleware,
    validateSchema(SWFDeviceDTO.manage.SWFDeviceCreateRequestDTO),
    DevicesControllers.SWF.device.createDevice
  ) // SWF 장치 추가
  .get(
    deviceControlMiddleware,
    (req, res, next) => {
      req.query.dt = 'SWF';
      next();
    },
    DevicesControllers.getDevices
  ); // SWF 장치 목록

router.route('/SWF/:deviceSrn')
  .get(
    deviceControlMiddleware,
    DevicesControllers.SWF.device.getDevice
  ) // 장치 정보(여기에 가능한 커맨드도 보내야함)
  .put(
    csrfDeviceControlMiddleware,
    validateSchema(SWFDeviceDTO.manage.SWFDeviceUpdateRequestDTO),
    DevicesControllers.SWF.device.updateDevice
  ) // 장치 정보 수정
  .delete(
    csrfDeviceControlMiddleware,
    validateSchema(SWFDeviceDTO.manage.SWFDeviceDeleteRequestDTO),
    DevicesControllers.SWF.device.deleteDevice
  ); // 장치 등록 삭제

router.route('/SWF/:deviceSrn/Alarm/Setting')
  .post(
    csrfAlarmSettingMiddleware,
    validateSchema(SWFDeviceDTO.alarm.SWFAlarmCreateRequestDTO),
    DevicesControllers.SWF.alarm.createSetting
  ); // 알람 설정 추가

router.route('/SWF/:deviceSrn/Alarm/Setting/:rn')
  .put(
    csrfAlarmSettingMiddleware,
    validateSchema(SWFDeviceDTO.alarm.SWFAlarmUpdateRequestDTO),
    DevicesControllers.SWF.alarm.updateSetting,
  ) // 알람 설정 변경
  .delete(
    csrfAlarmSettingMiddleware,
    validateSchema(SWFDeviceDTO.alarm.SWFAlarmDeleteRequestDTO),
    DevicesControllers.SWF.alarm.deleteSetting
  ); // 알람 설정 삭제

// if (config.runEnv === 'development') { //  개발환경에서만 활성화
//   router.post(
//     '/SWF/:deviceSrn/Alarm/Alert',
//     requireAccessToken({
//       csrf: true,
//       permissions: ['ALARM_SETTINGS', 'ALARM_MONITORING'],
//       checkRole: 'SUPER_ADMIN',
//       useHierarchyRole: false,
//     }),
//     validateSchema(DeviceDTO.alarm.SWF.SWFAlarmAlertRequestDTO),
//     DevicesControllers.SWF.alarm.makeAlarmBySetting
//   );
// }

router.post(
  '/SWF/:deviceSrn/Alarm/:rn/recog',
  csrfAlarmMonitoringMiddleware,
  validateSchema(SWFDeviceDTO.alarm.SWFAlarmRecogRequestDTO),
  DevicesControllers.SWF.alarm.makeRecog
);

router.route('/SWF/:deviceSrn/refresh')
  .post(
    csrfValveControlMiddleware,
    validateSchema(SWFDeviceDTO.control.SWFDeviceRefreshRequestDTO),
    DevicesControllers.SWF.request.requestNewData,
  ); // 데이터 갱신

router.route('/SWF/:deviceSrn/rebooting')
  .post(
    csrfValveControlMiddleware,
    validateSchema(SWFDeviceDTO.control.SWFDevicReboodRequestDTO),
    DevicesControllers.SWF.request.requestRemoteBoot,
  ); // 장치 원격 부팅 요청

router.route('/SWF/:deviceSrn/DO')
  .post(
    csrfSensorCleaningMiddleware,
    validateSchema(SWFDeviceDTO.control.SWFDevicDORequestDTO),
    DevicesControllers.SWF.aodo.createDO,
  );

router.route('/SWF/:deviceSrn/AO')
  .post(
    csrfValveControlMiddleware,
    validateSchema(SWFDeviceDTO.control.SWFDevicAORequestDTO),
    DevicesControllers.SWF.aodo.createAO
  );

// INFO route update
router.route('/SWF/:deviceSrn/INFO')
  .post(
    csrfValveControlMiddleware,
    validateSchema(SWFDeviceDTO.control.SWFDevicINFORequestDTO),
    DevicesControllers.SWF.aodo.createINFO
  );

router.get(
  '/SWF/:deviceSrn/AI',
  requireAccessToken(),
  validateSchema(SWFDeviceDTO.manage.SWFDeviceAIListRequestDTO),
  DevicesControllers.SWF.aidi.getAI
);
router.get(
  '/SWF/:deviceSrn/AI/last',
  requireAccessToken(),
  validateSchema(SWFDeviceDTO.manage.SWFDeviceAILastRequestDTO),
  DevicesControllers.SWF.aidi.getLastAI
);
router.get(
  '/SWF/:deviceSrn/DI',
  requireAccessToken(),
  validateSchema(SWFDeviceDTO.manage.SWFDeviceDIListRequestDTO),
  DevicesControllers.SWF.aidi.getDI
);
router.get(
  '/SWF/:deviceSrn/DI/last',
  requireAccessToken(),
  validateSchema(SWFDeviceDTO.manage.SWFDeviceDILastRequestDTO),
  DevicesControllers.SWF.aidi.getLastDI
);
router.get(
  '/SWF/:deviceSrn/AIDI',
  requireAccessToken(),
  validateSchema(SWFDeviceDTO.manage.SWFDeviceAIDIListRequestDTO),
  DevicesControllers.SWF.aidi.getAIDI
);


module.exports = router;