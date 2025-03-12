const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const errors = require('../../../utils/response/errors');

const DeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');

const SUCCESS_CODE = {
  LAST_AI: `CTR_DVCS_IN_001`,
  LAST_DI: `CTR_DVCS_IN_002`,
  LIST_AI: `CTR_DVCS_IN_003`,
  LIST_DI: `CTR_DVCS_IN_004`,
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_IN_001',
    'Unexpected error processing data-input requests'
  ),
  DEVICE_TYPE_MISMATCH: new errors.BadRequestError(
    'ERR_CTR_DVCS_IN_002',
    'Device type is not ADS.'
  ),
  GET_LAST_AI_FAIL: new errors.InternalServerError(
    'ERR_CTR_DVCS_IN_003',
    'Failed to get last AI value'
  ),
  GET_LAST_DI_FAIL: new errors.InternalServerError(
    'ERR_CTR_DVCS_IN_004',
    'Failed to get last DI value'
  ),
  GET_LIST_AI_FAIL: new errors.InternalServerError(
    'ERR_CTR_DVCS_IN_005',
    'Failed to get list AI value'
  ),
  GET_LIST_DI_FAIL: new errors.InternalServerError(
    'ERR_CTR_DVCS_IN_006',
    'Failed to get list DI value'
  ),
};

const getLastAI = wrapAsyncDBController(async (req, res, next) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'ADS')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const recive = await onem2m.core.get(`${deviceSrn}/AI/la`);
    if (recive.err) throw ERROR_CODES.GET_LAST_AI_FAIL;

    const parsed = bluesen.parseAnalogHexString(recive.con, bluesen.ADS.define.ValidateSchema.AI.rawSchema);
    return res.success(SUCCESS_CODE.LAST_AI, parsed);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const getLastDI = wrapAsyncDBController(async (req, res, next) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'ADS')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const recive = await onem2m.core.get(`${deviceSrn}/DI/la`);
    if (recive.err) throw ERROR_CODES.GET_LAST_DI_FAIL;

    const parsed = bluesen.parseDigitalHexString(recive.con, bluesen.ADS.define.ValidateSchema.DI.rawSchema);
    return res.success(SUCCESS_CODE.LAST_DI, parsed);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const getAI = wrapAsyncDBController(async (req, res, next) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'ADS')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const { start, end } = req.query;

    const ms = start ? onem2m.stringfyDateTime(start) : undefined;
    const us = end ? onem2m.stringfyDateTime(end) : undefined;

    const [aiResponse, firstRecive, lastRecive] = await Promise.all([
      onem2m.fetchAllOnem2mData(
        `${deviceSrn}/AI`,
        {
          rcn: 4,
          ty: 4,
          ms,
          us
        },
        (response) => {
          return response['m2m:rsp']?.['m2m:cin'] ?? [];
        },
        (accumulated, cinList) => {
          const parsed = cinList.map(cin => ({
            dt: onem2m.parseDateTime(cin.lt),
            data: bluesen.parseAnalogHexString(
              cin.con,
              bluesen.ADS.define.ValidateSchema.AI.rawSchema
            )
          }));
          return [...accumulated, ...parsed];
        }
      ),
      onem2m.core.get(`${deviceSrn}/AI/ol`),
      onem2m.core.get(`${deviceSrn}/AI/la`),
    ]);
    if (aiResponse.err || firstRecive.err || lastRecive.err) throw ERROR_CODES.GET_LIST_AI_FAIL;

    return res.success(
      SUCCESS_CODE.LIST_AI,
      {
        data: aiResponse,
        limitRange: {
          start: onem2m.parseDateTime(firstRecive['m2m:cin'].lt),
          end: onem2m.parseDateTime(lastRecive['m2m:cin'].lt),
        }
      }
    );
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const getDI = wrapAsyncDBController(async (req, res, next) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'ADS')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const { start, end } = req.query;

    const ms = start ? onem2m.stringfyDateTime(start) : undefined;
    const us = end ? onem2m.stringfyDateTime(end) : undefined;

    const [aiResponse, firstRecive, lastRecive] = await Promise.all([
      onem2m.fetchAllOnem2mData(
        `${deviceSrn}/AI`,
        {
          rcn: 4,
          ty: 4,
          ms,
          us
        },
        (response) => {
          return response['m2m:rsp']?.['m2m:cin'] ?? [];
        },
        (accumulated, cinList) => {
          const parsed = cinList.map(cin => ({
            dt: onem2m.parseDateTime(cin.lt),
            data: bluesen.parseAnalogHexString(
              cin.con,
              bluesen.ADS.define.ValidateSchema.AI.rawSchema
            )
          }));
          return [...accumulated, ...parsed];
        }
      ),
      onem2m.core.get(`${deviceSrn}/DI/ol`),
      onem2m.core.get(`${deviceSrn}/DI/la`),
    ]);
    if (aiResponse.err || firstRecive.err || lastRecive.err)
      throw ERROR_CODES.GET_LIST_DI_FAIL;

    return res.success(
      SUCCESS_CODE.LIST_DI,
      {
        data: aiResponse,
        limitRange: {
          start: onem2m.parseDateTime(firstRecive['m2m:cin'].lt),
          end: onem2m.parseDateTime(lastRecive['m2m:cin'].lt),
        }
      }
    );
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

module.exports = {
  getLastAI,
  getLastDI,
  getAI,
  getDI,
};