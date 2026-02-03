const cacheClient = require('./mqtt/sub/cache');

/** API로 AO/DO/INFO 저장 시 서버 메모리에 보관 → 새로고침 시 장치 캐시 미반영 전까지 이 값 사용 */
const localDeviceOverrides = new Map();

function localKey(deviceSrn, tdType) {
  return `${deviceSrn}:${tdType}`;
}

exports.get = (deviceSrn, tdType) => {
  const override = localDeviceOverrides.get(localKey(deviceSrn, tdType));
  if (override != null) return override;
  return cacheClient.getDevice(deviceSrn, tdType);
};

exports.set = (deviceSrn, tdType, data) => {
  localDeviceOverrides.set(localKey(deviceSrn, tdType), data);
  return cacheClient.setDevice(deviceSrn, tdType, data);
};

exports.update = (deviceSrn, tdType, data) => cacheClient.updateDevice(deviceSrn, tdType, data);