const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const errors = require('../../../utils/response/errors');
const deviceCache = require('../../../messaging/deviceCacheManager');

const DeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');

const SUCCESS_CODE = `CTR_DVCS_OUT_001`;

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_OUT_001',
    'Unexpected error processing alarm-related requests'
  ),
  DEVICE_TYPE_MISMATCH: new errors.BadRequestError(
    'ERR_CTR_DVCS_OUT_002',
    'Device type is not ADS.'
  ),
  CREATE_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_OUT_002',
    'Failed to add device data.'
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
  const rn = new Date().toISOString();
  const con = {
    requester: `bluesen-rms:${user.email}`,
    request_time: new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14),
    request_type: requestType === 'DO' ? 0 : 1,
    request_body: cinRn
  };

  return onem2m.createContainerAndContent(baseRn, rn, con);
};

const createDO = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'ADS')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const _con = {
      local_driving_ctrl: false,
      remote_driving_ctrl: false,
      em_closing_enable_ctrl: false,
      time_drving_enable_ctrl: false,
      evalve_auto_ctrl: false,
      evalve_manual_ctrl: false,
      evalve_step_manual_ctrl: false,
      evalve_open_ctrl: false,
      evalve_stop_ctrl: false,
      evalve_close_ctrl: false,
      evalve_step_apply_ctrl: false,
      cl_select_enable_ctrl: false,
      tu_select_enable_ctrl: false,
      ph_select_enable_ctrl: false,
      ec_select_enable_ctrl: false,
      i5_tu_cleaning_open_ctrl: false,
      i5_tu_cleaning_close_ctrl: false,
      i5_cl_cleaning_open_ctrl: false,
      i5_cl_cleaning_close_ctrl: false,
      ...req.body,
    };

    const con = bluesen.serializeDigitalHexString(_con, bluesen.ADS.define.ValidateSchema.DO.rawSchema);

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

    const requestRecive = await _createRequest(deviceSrn, "DO", req.user, cin.rn);
    if (requestRecive.err)
      throw ERROR_CODES.CREATE_FAIL;

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "CONTROL",
      additionalMessage: `• ${await req.user.data.name}(#${req.user.id}) • @디지털출력`
    });
    return res.status(201).success(SUCCESS_CODE, {
      lt: cin.lt,
      rn: cin.rn,
      con: cin.con
    });
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    console.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const createAO = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'ADS')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const _con = {
      time_driving_hh_set: 0,
      time_driving_mm_set: 0,
      time_driving_duration_set: 0,
      em_closing_time_set: 0,
      ctrlbox_lotemp_set: 0,
      ctrlbox_lotemp_duration_set: 0,
      ctrlbox_lotemp_openrate_set: 0,
      ctrlbox_heater_temp_set: 0,
      ctrlbox_fan_temp_set: 0,
      pipe_depth_set: 0,
      step1_pipe_len_set: 0,
      step2_pipe_len_set: 0,
      step3_pipe_len_set: 0,
      step4_pipe_len_set: 0,
      step5_pipe_len_set: 0,
      step1_openrate_set: 0,
      step2_openrate_set: 0,
      step3_openrate_set: 0,
      step4_openrate_set: 0,
      step5_openrate_set: 0,
      manual_openrate_set: 0,
      cl_th_set: 0,
      cl_avr_set: 0,
      cl_delaytime_set: 0,
      tu_th_set: 0,
      tu_surcharge_set: 0,
      tu_delaytime_set: 0,
      ph_loth_set: 0,
      ph_hith_set: 0,
      ph_discount_set: 0,
      ph_surcharge_set: 0,
      ph_delaytime_set: 0,
      ec_loth_set: 0,
      ec_hith_set: 0,
      ec_discount_set: 0,
      ec_surcharge_set: 0,
      ec_delaytime_set: 0,
      ...req.body,
    };

    const con = bluesen.serializeAnalogHexString(_con, bluesen.ADS.define.ValidateSchema.AO.rawSchema);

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

    const requestRecive = await _createRequest(deviceSrn, "AO", req.user, cin.rn);
    if (requestRecive.err)
      throw ERROR_CODES.CREATE_FAIL;

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "CONTROL",
      additionalMessage: `• ${await req.user.data.name}(#${req.user.id}) • @아날로그출력`
    });
    return res.status(201).success(SUCCESS_CODE, {
      lt: cin.lt,
      rn: cin.rn,
      con: cin.con
    });
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    console.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  createDO,
  createAO,
};