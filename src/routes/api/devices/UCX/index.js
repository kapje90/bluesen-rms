const express = require('express');
const router = express.Router();

const UCXDeviceDTO = require('./dto');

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

router.route('/UCX')
  .post(
    csrfDeviceControlMiddleware,
    validateSchema(UCXDeviceDTO.manage.UCXDeviceCreateRequestDTO),
    DevicesControllers.UCX.device.createDevice
  ) // UCX 장치 추가
  .get(
    deviceControlMiddleware,
    (req, res, next) => {
      req.query.dt = 'UCX';
      next();
    },
    DevicesControllers.getDevices
  ); // UCX 장치 목록

router.route('/UCX/:deviceSrn')
  .get(
    deviceControlMiddleware,
    DevicesControllers.UCX.device.getDevice
  ) // 장치 정보(여기에 가능한 커맨드도 보내야함)
  .put(
    csrfDeviceControlMiddleware,
    validateSchema(UCXDeviceDTO.manage.UCXDeviceUpdateRequestDTO),
    DevicesControllers.UCX.device.updateDevice
  ) // 장치 정보 수정
  .delete(
    csrfDeviceControlMiddleware,
    validateSchema(UCXDeviceDTO.manage.UCXDeviceDeleteRequestDTO),
    DevicesControllers.UCX.device.deleteDevice
  ); // 장치 등록 삭제

router.route('/UCX/:deviceSrn/Alarm/Setting')
  .post(
    csrfAlarmSettingMiddleware,
    validateSchema(UCXDeviceDTO.alarm.UCXAlarmCreateRequestDTO),
    DevicesControllers.UCX.alarm.createSetting
  ); // 알람 설정 추가

router.route('/UCX/:deviceSrn/Alarm/Setting/:rn')
  .put(
    csrfAlarmSettingMiddleware,
    validateSchema(UCXDeviceDTO.alarm.UCXAlarmUpdateRequestDTO),
    DevicesControllers.UCX.alarm.updateSetting,
  ) // 알람 설정 변경
  .delete(
    csrfAlarmSettingMiddleware,
    validateSchema(UCXDeviceDTO.alarm.UCXAlarmDeleteRequestDTO),
    DevicesControllers.UCX.alarm.deleteSetting
  ); // 알람 설정 삭제

// if (config.runEnv === 'development') { //  개발환경에서만 활성화
//   router.post(
//     '/UCX/:deviceSrn/Alarm/Alert',
//     requireAccessToken({
//       csrf: true,
//       permissions: ['ALARM_SETTINGS', 'ALARM_MONITORING'],
//       checkRole: 'SUPER_ADMIN',
//       useHierarchyRole: false,
//     }),
//     validateSchema(DeviceDTO.alarm.UCX.UCXAlarmAlertRequestDTO),
//     DevicesControllers.UCX.alarm.makeAlarmBySetting
//   );
// }

router.post(
  '/UCX/:deviceSrn/Alarm/:rn/recog',
  csrfAlarmMonitoringMiddleware,
  validateSchema(UCXDeviceDTO.alarm.UCXAlarmRecogRequestDTO),
  DevicesControllers.UCX.alarm.makeRecog
);

router.route('/UCX/:deviceSrn/refresh')
  .post(
    csrfValveControlMiddleware,
    validateSchema(UCXDeviceDTO.control.UCXDeviceRefreshRequestDTO),
    DevicesControllers.UCX.request.requestNewData,
  ); // 데이터 갱신

router.route('/UCX/:deviceSrn/rebooting')
  .post(
    csrfValveControlMiddleware,
    validateSchema(UCXDeviceDTO.control.UCXDevicReboodRequestDTO),
    DevicesControllers.UCX.request.requestRemoteBoot,
  ); // 장치 원격 부팅 요청

router.route('/UCX/:deviceSrn/DO')
  .post(
    csrfSensorCleaningMiddleware,
    validateSchema(UCXDeviceDTO.control.UCXDevicDORequestDTO),
    DevicesControllers.UCX.aodo.createDO,
  );

router.route('/UCX/:deviceSrn/AO')
  .post(
    csrfValveControlMiddleware,
    validateSchema(UCXDeviceDTO.control.UCXDevicAORequestDTO),
    DevicesControllers.UCX.aodo.createAO
  );

router.get(
  '/UCX/:deviceSrn/AI',
  requireAccessToken(),
  validateSchema(UCXDeviceDTO.manage.UCXDeviceAIListRequestDTO),
  DevicesControllers.UCX.aidi.getAI
);
router.get(
  '/UCX/:deviceSrn/AI/last',
  requireAccessToken(),
  validateSchema(UCXDeviceDTO.manage.UCXDeviceAILastRequestDTO),
  DevicesControllers.UCX.aidi.getLastAI
);
router.get(
  '/UCX/:deviceSrn/DI',
  requireAccessToken(),
  validateSchema(UCXDeviceDTO.manage.UCXDeviceDIListRequestDTO),
  DevicesControllers.UCX.aidi.getDI
);
router.get(
  '/UCX/:deviceSrn/DI/last',
  requireAccessToken(),
  validateSchema(UCXDeviceDTO.manage.UCXDeviceDILastRequestDTO),
  DevicesControllers.UCX.aidi.getLastDI
);
router.get(
  '/UCX/:deviceSrn/AIDI',
  requireAccessToken(),
  validateSchema(UCXDeviceDTO.manage.UCXDeviceAIDIListRequestDTO),
  DevicesControllers.UCX.aidi.getAIDI
);


module.exports = router;