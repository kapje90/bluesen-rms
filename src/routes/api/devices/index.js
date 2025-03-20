const config = require('../../../../config');
const express = require('express');
const router = express.Router();

const DeviceDTO = require('./dto');

const { validateSchema } = require('../../../middleware/validate');
const { requireAccessToken } = require('../../../middleware/jwt');
const DevicesControllers = require('../../../controllers/devices');

const deviceControlMiddleware = requireAccessToken({
  permissions: ['DEVICE_MANAGEMENT']
});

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

router.route('/ADS')
  .post(
    csrfDeviceControlMiddleware,
    validateSchema(DeviceDTO.manage.ADS.ADSDeviceCreateRequestDTO),
    DevicesControllers.ADS.device.createDevice
  ) // ADS 장치 추가
  .get((req, res) => { next(); }); // ADS 장치 목록

router.route('/ADS/:deviceSrn')
  .get((req, res, next) => { next(); }) // 장치 정보(여기에 가능한 커맨드도 보내야함)
  .put(
    csrfDeviceControlMiddleware,
    validateSchema(DeviceDTO.manage.ADS.ADSDeviceUpdateRequestDTO),
    DevicesControllers.ADS.device.updateDevice
  ) // 장치 정보 수정
  .delete(
    csrfDeviceControlMiddleware,
    validateSchema(DeviceDTO.manage.ADS.ADSDeviceDeleteRequestDTO),
    DevicesControllers.ADS.device.deleteDevice
  ); // 장치 등록 삭제

router.route('/ADS/:deviceSrn/Alarm/Setting')
  .post(
    csrfAlarmSettingMiddleware,
    validateSchema(DeviceDTO.alarm.ADS.ADSAlarmCreateRequestDTO),
    DevicesControllers.ADS.alarm.createSetting
  ); // 알람 설정 추가

router.route('/ADS/:deviceSrn/Alarm/Setting/:rn')
  .put(
    csrfAlarmSettingMiddleware,
    validateSchema(DeviceDTO.alarm.ADS.ADSAlarmUpdateRequestDTO),
    DevicesControllers.ADS.alarm.updateSetting,
  ) // 알람 설정 변경
  .delete(
    csrfAlarmSettingMiddleware,
    validateSchema(DeviceDTO.alarm.ADS.ADSAlarmDeleteRequestDTO),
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
  validateSchema(DeviceDTO.alarm.ADS.ADSAlarmRecogRequestDTO),
  DevicesControllers.ADS.alarm.makeRecog
);

router.route('/ADS/:deviceSrn/refresh')
  .post(
    csrfValveControlMiddleware,
    validateSchema(DeviceDTO.control.ADS.ADSDeviceRefreshRequestDTO),
    DevicesControllers.ADS.request.requestNewData,
  ); // 데이터 갱신

router.route('/ADS/:deviceSrn/rebooting')
  .post(
    csrfValveControlMiddleware,
    validateSchema(DeviceDTO.control.ADS.ADSDevicReboodRequestDTO),
    DevicesControllers.ADS.request.requestRemoteBoot,
  ); // 장치 원격 부팅 요청

router.route('/ADS/:deviceSrn/DO')
  .post(
    csrfSensorCleaningMiddleware,
    validateSchema(DeviceDTO.control.ADS.ADSDevicDORequestDTO),
    DevicesControllers.ADS.aodo.createDO,
  );


router.route('/ADS/:deviceSrn/AO')
  .post(
    csrfValveControlMiddleware,
    validateSchema(DeviceDTO.control.ADS.ADSDevicAORequestDTO),
    DevicesControllers.ADS.aodo.createAO
  );

router.get(
  '/ADS/:deviceSrn/AI',
  requireAccessToken(),
  validateSchema(DeviceDTO.manage.ADS.ADSDeviceAIListRequestDTO),
  DevicesControllers.ADS.aidi.getAI
);
router.get(
  '/ADS/:deviceSrn/AI/last',
  requireAccessToken(),
  validateSchema(DeviceDTO.manage.ADS.ADSDeviceAILastRequestDTO),
  DevicesControllers.ADS.aidi.getLastAI
);
router.get(
  '/ADS/:deviceSrn/DI',
  requireAccessToken(),
  validateSchema(DeviceDTO.manage.ADS.ADSDeviceDIListRequestDTO),
  DevicesControllers.ADS.aidi.getDI
);
router.get(
  '/ADS/:deviceSrn/DI/last',
  requireAccessToken(),
  validateSchema(DeviceDTO.manage.ADS.ADSDeviceDILastRequestDTO),
  DevicesControllers.ADS.aidi.getLastDI
);
router.get(
  '/ADS/:deviceSrn/AIDI',
  requireAccessToken(),
  validateSchema(DeviceDTO.manage.ADS.ADSDeviceAIDIListRequestDTO),
  DevicesControllers.ADS.aidi.getAIDI
);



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