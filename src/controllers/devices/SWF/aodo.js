const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const errors = require('../../../utils/response/errors');

const DeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');

const socketJwt = require('../../../messaging/socket/middleware/jwt');
const deviceCache = require('../../../messaging/deviceCacheManager');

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

    // 누락된 필드를 0으로 채우기 (데이터 증발 방지)
    const aoFields = bluesen.SWF.define.ValidateSchema.AO.rawSchema.fields;
    aoFields.forEach(field => {
      if (req.body[field.name] === undefined || req.body[field.name] === null) {
        req.body[field.name] = 0;
      }
    });

    const con = bluesen.serializeAnalogHexString(req.body, bluesen.SWF.define.ValidateSchema.AO.rawSchema);



    const recive = await onem2m.core.create(
      4,
      deviceSrn,
      "AO",
      {
        con,
      }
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

    // 세정설정(AO) 저장 후 장치 캐시 갱신 → 페이지 새로고침 시 수정된 값이 유지되도록 함
    const aoResponse = {
      event: 'AO',
      srn: device.srn,
      data: { ...req.body },
      dt: cin.lt,
      st: cin.st
    };
    deviceCache.set(device.srn, 'AO', aoResponse);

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

    // DEBUGGING START
    console.log('[createINFO] device.extra_json type:', typeof device.extra_json);
    console.log('[createINFO] device.extra_json value:', JSON.stringify(device.extra_json, null, 2));
    console.log('[createINFO] req.body type:', typeof req.body);
    console.log('[createINFO] req.body value:', JSON.stringify(req.body, null, 2));

    let parsedExtra = device.extra_json;
    if (typeof parsedExtra === 'string') {
      parsedExtra = JSON.parse(parsedExtra); // Double check parsing if string
    }

    const mergedExtraJson = {
      ...parsedExtra,
      ...req.body
    };
    console.log('[createINFO] mergedExtraJson value:', JSON.stringify(mergedExtraJson, null, 2));
    // DEBUGGING END

    // Update DB with operation settings (INFO) 
    await deviceRep.updateDevice(device.idx, {
      extra_json: JSON.stringify(mergedExtraJson)
    });

    const cntAndCin = await onem2m.createContentOrLastContainer(
      `${device.srn}`,
      `Info`,
      JSON.stringify({
        serial_number: device.srn,
        installation_date: device.install_dt,
        city: device.city,
        address: device.address,
        latitude: device.lat,
        longitude: device.lng,
        ...mergedExtraJson
      })
    );

    if (cntAndCin.err) {
      console.error('[createINFO] OneM2M Create Error:', JSON.stringify(cntAndCin.err));
      throw new errors.BadRequestError('ERR_CTR_DVCS_OUT_003', `OneM2M Create Failed: ${cntAndCin.err.message || JSON.stringify(cntAndCin.err)}`);
    }

    const cin = cntAndCin.cin || cntAndCin || {};
    // note: createContentOrLastContainer returns {cnt, cin} or cin depending on implementation, 
    // but based on easyway.js: returns cinRecive (which has m2m:cin) OR recive.cin.
    // actually easyway.js createContentOrLastContainer returns `cinRecive` object from core.create 
    // OR `recive.cin` if it had to create container.
    // Let's standardise extraction.

    const requestRecive = await _createRequest(deviceSrn, "INFO", await req.user.data, cin.rn || (cin['m2m:cin'] ? cin['m2m:cin'].rn : 'unknown'));

    if (requestRecive.err) {
      console.error('[createINFO] Request Create Error:', JSON.stringify(requestRecive.err));
      throw new errors.BadRequestError('ERR_CTR_DVCS_OUT_003', `Request Create Failed: ${requestRecive.err.message || JSON.stringify(requestRecive.err)}`);
    }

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
        type_description: '장치제어 (운영설정)',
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