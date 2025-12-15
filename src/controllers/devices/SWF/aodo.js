const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const errors = require('../../../utils/response/errors');

const DeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');

const socketJwt = require('../../../messaging/socket/middleware/jwt');

const SUCCESS_CODE = `CTR_DVCS_OUT_001`;

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_OUT_001',
    'Unexpected error processing alarm-related requests'
  ),
  DEVICE_TYPE_MISMATCH: new errors.BadRequestError(
    'ERR_CTR_DVCS_OUT_002',
    'Device type is not SWF.'
  ),
  CREATE_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_OUT_003',
    'Failed to add device data.'
  ),
  FORBIDDEN: new errors.ForbiddenError(
    'ERR_CTR_DVCS_OUT_004',
    'Contains fields for permissions that cannot be worked.'
  ),
  NOT_IMPLEMENT: new errors.NotFoundError(
    'ERR_CTR_DVCS_OUT_005',
    'It is not currently implemented.'
  ),
};

/**
 * 
 * @param {string} deviceSrn 
 * @param {"DO"|"AO"} requestType 
 * @param {{email: string}} user 
 * @param {string} cinRn 
 */
const _createRequest = (deviceSrn, requestType, user, cinRn) => {
  const baseRn = `${deviceSrn}/Info/Request`;
  const now = new Date();
  const rn = now.toISOString();
  now.setHours(now.getHours() + 2);
  const et = onem2m.stringfyDateTime(now);
  const con = {
    requester: `bluesen-rms:${user.email}`,
    request_time: rn.replace(/[-:T.Z]/g, '').slice(0, 14),
    request_type: requestType === 'DO' ? 0 : 1,
    request_body: cinRn
  };

  return onem2m.createContainerAndContentAndSub(
    baseRn,
    rn,
    bluesen.SUB_NAME,
    bluesen.createNotiUrl(),
    con,
    { et }
  );
};

const createDO = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'SWF')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const filterd = socketJwt.filterDataByPermissions(req.body, req.user.userPermissions);
    if (Object.keys(filterd).length !== Object.keys(req.body).length)
      throw ERROR_CODES.FORBIDDEN;

    const con = bluesen.serializeDigitalHexString(req.body, bluesen.SWF.define.ValidateSchema.DO.rawSchema);

    const recive = await onem2m.core.create(
      4,
      deviceSrn,
      "DO",
      {
        con,
      }
    );

    if (recive.err)
      throw ERROR_CODES.CREATE_FAIL;

    const cin = recive['m2m:cin'] || {};

    const requestRecive = await _createRequest(deviceSrn, "DO", await req.user.data, cin.rn);
    if (requestRecive.err)
      throw ERROR_CODES.CREATE_FAIL;

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "CONTROL",
      extraInfo: {
        user_idx: req.user.id,
        user_name: (await req.user.data).name,
        user_email: (await req.user.data).email,
        target_device_idx: device.idx,
        target_device_address: device.address,
        type_description: '장치제어',
        action: bluesen.SWF.define.enrichDeviceOutputs(req.body)
      }
    });
    return res.status(201).success(SUCCESS_CODE, {
      request_time: requestRecive.cnt.rn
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

const createAO = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'SWF')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const filterd = socketJwt.filterDataByPermissions(req.body, req.user.userPermissions);
    if (Object.keys(filterd).length !== Object.keys(req.body).length)
      throw ERROR_CODES.FORBIDDEN;

    const con = bluesen.serializeAnalogHexString(req.body, bluesen.SWF.define.ValidateSchema.AO.rawSchema);

    const recive = await onem2m.createContentOrLastContainer(
      deviceSrn,
      "AO/Setting",
      con
    );

    if (recive.err)
      throw ERROR_CODES.CREATE_FAIL;

    const cin = recive['m2m:cin'] || {};

    const requestRecive = await _createRequest(deviceSrn, "AO", await req.user.data, cin.rn);
    if (requestRecive.err)
      throw ERROR_CODES.CREATE_FAIL;

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "CONTROL",
      extraInfo: {
        user_idx: req.user.id,
        user_name: (await req.user.data).name,
        user_email: (await req.user.data).email,
        target_device_idx: device.idx,
        target_device_address: device.address,
        type_description: '장치제어',
        action: bluesen.SWF.define.enrichDeviceOutputs(req.body)
      }
    });
    return res.status(201).success(SUCCESS_CODE, {
      request_time: requestRecive.cnt.rn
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

const createINFO = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'SWF')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const filterd = socketJwt.filterDataByPermissions(req.body, req.user.userPermissions);
    if (Object.keys(filterd).length !== Object.keys(req.body).length)
      throw ERROR_CODES.FORBIDDEN;

    const recive = await onem2m.core.create(
      4,
      `${device.srn}`,
      `Info`,
      {
        con: {
          serial_number: device.srn,
          installation_date: device.install_dt,
          city: device.city,
          address: device.address,
          latitude: device.lat,
          longitude: device.lng,
          ...device.extra_json
        }
      }
    );

    if (recive.err)
      throw ERROR_CODES.CREATE_FAIL;

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "CONTROL",
      extraInfo: {
        user_idx: req.user.id,
        user_name: (await req.user.data).name,
        user_email: (await req.user.data).email,
        target_device_idx: device.idx,
        target_device_address: device.address,
        type_description: '장치제어',
        action: bluesen.SWF.define.enrichDeviceOutputs(req.body)
      }
    });
    return res.status(201).success(SUCCESS_CODE, {
      request_time: requestRecive.cnt.rn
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
  createDO,
  createAO,
  createINFO,
};