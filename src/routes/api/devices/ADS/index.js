const express = require('express');
const router = express.Router();

const ADSDeviceDTO = require('./dto');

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

const deviceControlMiddleware = requireAccessToken({
  permissions: ['DEVICE_MANAGEMENT']
});

router.route('/ADS')
  .post(
    csrfDeviceControlMiddleware,
    validateSchema(ADSDeviceDTO.manage.ADSDeviceCreateRequestDTO),
    DevicesControllers.ADS.device.createDevice
  ) // ADS 장치 추가
  .get(
    deviceControlMiddleware,
    (req, res, next) => {
      req.query.dt = 'ADS';
      next();
    },
    DevicesControllers.getDevices
  ); // ADS 장치 목록

router.route('/ADS/:deviceSrn')
  .get(
    deviceControlMiddleware,
    DevicesControllers.ADS.device.getDevice
  ) // 장치 정보(여기에 가능한 커맨드도 보내야함)
  .put(
    csrfDeviceControlMiddleware,
    validateSchema(ADSDeviceDTO.manage.ADSDeviceUpdateRequestDTO),
    DevicesControllers.ADS.device.updateDevice
  ) // 장치 정보 수정
  .delete(
    csrfDeviceControlMiddleware,
    validateSchema(ADSDeviceDTO.manage.ADSDeviceDeleteRequestDTO),
    DevicesControllers.ADS.device.deleteDevice
  ); // 장치 등록 삭제

router.route('/ADS/:deviceSrn/Alarm/Setting')
  .post(
    csrfAlarmSettingMiddleware,
    validateSchema(ADSDeviceDTO.alarm.ADSAlarmCreateRequestDTO),
    DevicesControllers.ADS.alarm.createSetting
  ); // 알람 설정 추가

router.route('/ADS/:deviceSrn/Alarm/Setting/:rn')
  .put(
    csrfAlarmSettingMiddleware,
    validateSchema(ADSDeviceDTO.alarm.ADSAlarmUpdateRequestDTO),
    DevicesControllers.ADS.alarm.updateSetting,
  ) // 알람 설정 변경
  .delete(
    csrfAlarmSettingMiddleware,
    validateSchema(ADSDeviceDTO.alarm.ADSAlarmDeleteRequestDTO),
    DevicesControllers.ADS.alarm.deleteSetting
  ); // 알람 설정 삭제

// if (config.runEnv === 'development') { //  개발환경에서만 활성화
//   router.post(
//     '/ADS/:deviceSrn/Alarm/Alert',
//     requireAccessToken({
//       csrf: true,
//       permissions: ['ALARM_SETTINGS', 'ALARM_MONITORING'],
//       checkRole: 'SUPER_ADMIN',
//       useHierarchyRole: false,
//     }),
//     validateSchema(DeviceDTO.alarm.ADS.ADSAlarmAlertRequestDTO),
//     DevicesControllers.ADS.alarm.makeAlarmBySetting
//   );
// }

router.post(
  '/ADS/:deviceSrn/Alarm/:rn/recog',
  csrfAlarmMonitoringMiddleware,
  validateSchema(ADSDeviceDTO.alarm.ADSAlarmRecogRequestDTO),
  DevicesControllers.ADS.alarm.makeRecog
);

router.route('/ADS/:deviceSrn/refresh')
  .post(
    csrfValveControlMiddleware,
    validateSchema(ADSDeviceDTO.control.ADSDeviceRefreshRequestDTO),
    DevicesControllers.ADS.request.requestNewData,
  ); // 데이터 갱신

router.route('/ADS/:deviceSrn/rebooting')
  .post(
    csrfValveControlMiddleware,
    validateSchema(ADSDeviceDTO.control.ADSDevicReboodRequestDTO),
    DevicesControllers.ADS.request.requestRemoteBoot,
  ); // 장치 원격 부팅 요청

router.route('/ADS/:deviceSrn/DO')
  .post(
    csrfSensorCleaningMiddleware,
    validateSchema(ADSDeviceDTO.control.ADSDevicDORequestDTO),
    DevicesControllers.ADS.aodo.createDO,
  );


router.route('/ADS/:deviceSrn/AO')
  .post(
    csrfValveControlMiddleware,
    validateSchema(ADSDeviceDTO.control.ADSDevicAORequestDTO),
    DevicesControllers.ADS.aodo.createAO
  );

router.get(
  '/ADS/:deviceSrn/AI',
  requireAccessToken(),
  validateSchema(ADSDeviceDTO.manage.ADSDeviceAIListRequestDTO),
  DevicesControllers.ADS.aidi.getAI
);
router.get(
  '/ADS/:deviceSrn/AI/last',
  requireAccessToken(),
  validateSchema(ADSDeviceDTO.manage.ADSDeviceAILastRequestDTO),
  DevicesControllers.ADS.aidi.getLastAI
);
router.get(
  '/ADS/:deviceSrn/DI',
  requireAccessToken(),
  validateSchema(ADSDeviceDTO.manage.ADSDeviceDIListRequestDTO),
  DevicesControllers.ADS.aidi.getDI
);
router.get(
  '/ADS/:deviceSrn/DI/last',
  requireAccessToken(),
  validateSchema(ADSDeviceDTO.manage.ADSDeviceDILastRequestDTO),
  DevicesControllers.ADS.aidi.getLastDI
);
router.get(
  '/ADS/:deviceSrn/AIDI',
  requireAccessToken(),
  validateSchema(ADSDeviceDTO.manage.ADSDeviceAIDIListRequestDTO),
  DevicesControllers.ADS.aidi.getAIDI
);


module.exports = router