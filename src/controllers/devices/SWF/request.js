const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const UserRepository = require('../../../core/repository/user');
const DeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');

const errors = require('../../../utils/response/errors');

const SUCCESS_CODES = {
  NEW_DATA: 'CTR_DVCS_REQ_001',
  REMOTE_BOOT: 'CTR_DVCS_REQ_002',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_REQ_001',
    'Unexpected error processing new data requests'
  ),
  DEVICE_TYPE_MISMATCH: new errors.BadRequestError(
    'ERR_CTR_DVCS_REQ_002',
    'Device type is not SWF.'
  ),
  USER_NOT_FOUND: new errors.UnauthorizedError(
    'ERR_CTR_DVCS_REQ_003',
    'Invalid session due to user not found.'
  ),
  REQUEST_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_REQ_004',
    'Failed to send data update request or remote boot request'
  ),
};

const requestNewData = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    // DISPENSER 타입도 SWF로 처리 (DB에는 DISPENSER로 저장되어 있음)
    // SRN이 'SWF-'로 시작하는 경우도 SWF 장치로 인식
    const isSWFDevice = device && (
      device.type_name === 'SWF' || 
      device.type_name === 'DISPENSER' || 
      (device.srn && device.srn.startsWith('SWF-'))
    );
    
    if (!isSWFDevice)
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const user = await req.user.data;

    if (!user || !user.email)
      throw ERROR_CODES.USER_NOT_FOUND;

    const now = new Date();
    const nowIsoString = now.toISOString();
    now.setHours(now.getHours() + 2);
    const et = onem2m.stringfyDateTime(now);

    const baseRn = `${deviceSrn}/Info/Request`;
    const newRn = nowIsoString;
    const con = {
      requester: `bluesen-rms:${user.email}`,
      request_time: nowIsoString.replace(/[-:T.Z]/g, '').slice(0, 14),
      request_type: 2, // 데이터 조회
    };

    const recive = await onem2m.createContainerAndContentAndSub(
      baseRn,
      newRn,
      bluesen.SUB_NAME,
      bluesen.createNotiUrl(),
      con,
      { et }
    );
    if (recive.err)
      throw ERROR_CODES.REQUEST_FAIL;

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "CONTROL",
      extraInfo: {
        user_idx: req.user.id,
        user_name: user.name,
        user_email: user.email,
        target_device_idx: device.idx,
        target_device_address: device.address,
        type_description: '최신데이터 요청',
        action: {}
      }
    });
    return res.success(SUCCESS_CODES.NEW_DATA, {
      request_time: nowIsoString,
    });
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const requestRemoteBoot = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    // DISPENSER 타입도 SWF로 처리 (DB에는 DISPENSER로 저장되어 있음)
    // SRN이 'SWF-'로 시작하는 경우도 SWF 장치로 인식
    const isSWFDevice = device && (
      device.type_name === 'SWF' || 
      device.type_name === 'DISPENSER' || 
      (device.srn && device.srn.startsWith('SWF-'))
    );
    
    if (!isSWFDevice)
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const user = await req.user.data;
    if (!user || !user.email)
      throw ERROR_CODES.USER_NOT_FOUND;

    const now = new Date();
    const nowIsoString = now.toISOString();
    now.setHours(now.getHours() + 2);
    const et = onem2m.stringfyDateTime(now);

    const baseRn = `${deviceSrn}/Info/Request`;
    const newRn = nowIsoString;
    const con = {
      requester: `bluesen-rms:${user.email}`,
      request_time: nowIsoString.replace(/[-:T.Z]/g, '').slice(0, 14),
      request_type: 3, // 원격부팅
    };

    const recive = await onem2m.createContainerAndContentAndSub(
      baseRn,
      newRn,
      bluesen.SUB_NAME,
      bluesen.createNotiUrl(),
      con,
      { et }
    );
    if (recive.err)
      throw ERROR_CODES.REQUEST_FAIL;

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "CONTROL",
      extraInfo: {
        user_idx: req.user.id,
        user_name: user.name,
        user_email: user.email,
        target_device_idx: device.idx,
        target_device_address: device.address,
        type_description: '장치 재부팅 요청',
        action: {}
      }
    });
    return res.success(SUCCESS_CODES.REMOTE_BOOT, {
      request_time: nowIsoString,
    });
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  requestNewData,
  requestRemoteBoot
};