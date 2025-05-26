const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const { dateUtil } = require('../../../utils/data');
const errors = require('../../../utils/response/errors');

const DeviceRepository = require('../../../core/repository/device');
const DownloadService = require('../../../core/service/download');

const socketJwt = require('../../../messaging/socket/middleware/jwt');

const SUCCESS_CODE = {
  LAST_AI: `CTR_DVCS_IN_001`,
  LAST_DI: `CTR_DVCS_IN_002`,
  LIST_AI: `CTR_DVCS_IN_003`,
  LIST_DI: `CTR_DVCS_IN_004`,
  LIST_AIDI: `CTR_DVCS_IN_005`,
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
  GET_LIST_AI_DI_FAIL: new errors.InternalServerError(
    'ERR_CTR_DVCS_IN_006',
    'Failed to get list AI DI value'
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
    const filtered = socketJwt.filterDataByPermissions(parsed, req.user.userPermissions)
    return res.success(SUCCESS_CODE.LAST_AI, filtered);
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
    const filtered = socketJwt.filterDataByPermissions(parsed, req.user.userPermissions)
    return res.success(SUCCESS_CODE.LAST_DI, filtered);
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
          const parsed = cinList.map(cin => {
            const data = bluesen.parseAnalogHexString(
              cin.con,
              bluesen.ADS.define.ValidateSchema.AI.rawSchema
            )
            const filtered = socketJwt.filterDataByPermissions(data, req.user.userPermissions)
            return {
              dt: onem2m.parseDateTime(cin.lt),
              data: filtered
            }
          });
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

    const [diResponse, firstRecive, lastRecive] = await Promise.all([
      onem2m.fetchAllOnem2mData(
        `${deviceSrn}/DI`,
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
          const parsed = cinList.map(cin => {
            const data = bluesen.parseDigitalHexString(
              cin.con,
              bluesen.ADS.define.ValidateSchema.DI.rawSchema
            )
            const filtered = socketJwt.filterDataByPermissions(data, req.user.userPermissions)
            return {
              dt: onem2m.parseDateTime(cin.lt),
              data: filtered
            }
          });
          return [...accumulated, ...parsed];
        }
      ),
      onem2m.core.get(`${deviceSrn}/DI/ol`),
      onem2m.core.get(`${deviceSrn}/DI/la`),
    ]);
    if (diResponse.err || firstRecive.err || lastRecive.err)
      throw ERROR_CODES.GET_LIST_DI_FAIL;

    return res.success(
      SUCCESS_CODE.LIST_DI,
      {
        data: diResponse,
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

const mergeAndFlattenTimeSeriesData = (aiResponse, diResponse) => {
  const aiMap = new Map();
  const diMap = new Map();

  const timeSet = new Set();

  aiResponse.forEach(item => {
    const timeStr = item.dt.toISOString();
    aiMap.set(timeStr, item.data);
    timeSet.add(timeStr);
  });

  diResponse.forEach(item => {
    const timeStr = item.dt.toISOString();
    diMap.set(timeStr, item.data);
    timeSet.add(timeStr);
  });

  const allTimestamps = [...timeSet].sort();

  const result = [];
  const latestValues = {};

  for (const timestamp of allTimestamps) {
    const flattenedData = { dt: dateUtil.format(new Date(timestamp), '%y-%m-%d %H:%M') };

    const aiData = aiMap.get(timestamp);
    const diData = diMap.get(timestamp);

    if (aiData) {
      for (const key in aiData) {
        if (key === 'timestamp') continue;
        flattenedData[key] = aiData[key];
        latestValues[key] = aiData[key];
      }
    }

    if (diData) {
      for (const key in diData) {
        if (key === 'timestamp') continue;
        flattenedData[key] = diData[key];
        latestValues[key] = diData[key];
      }
    }

    for (const key in latestValues) {
      if (flattenedData[key] === undefined) {
        flattenedData[key] = latestValues[key];
      }
    }

    result.push(flattenedData);
  }

  const allKeys = new Set();
  result.forEach(item => {
    Object.keys(item).forEach(key => {
      if (key !== 'dt') allKeys.add(key);
    });
  });

  const futureValues = {};
  for (let i = result.length - 1; i >= 0; i--) {
    const item = result[i];

    for (const key of allKeys) {
      if (item[key] !== undefined) {
        futureValues[key] = item[key];
      } else if (futureValues[key] !== undefined) {
        item[key] = futureValues[key];
      }
    }
  }

  return result;
};

const getAIDI = wrapAsyncDBController(async (req, res, next) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device.type_name !== 'ADS')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const { start, end, mode = 'api', format = 'xlsx' } = req.query;

    const ms = start ? onem2m.stringfyDateTime(start) : undefined;
    const us = end ? onem2m.stringfyDateTime(end) : undefined;

    const [aiResponse, aiFirstReceive, aiLastReceive] = await Promise.all([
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
          const parsed = cinList.map(cin => {
            const data = bluesen.parseAnalogHexString(
              cin.con,
              bluesen.ADS.define.ValidateSchema.AI.rawSchema
            )
            const filtered = socketJwt.filterDataByPermissions(data, req.user.userPermissions)
            return {
              dt: onem2m.parseDateTime(cin.lt),
              data: filtered
            }
          });
          return [...accumulated, ...parsed];
        }
      ),
      onem2m.core.get(`${deviceSrn}/AI/ol`),
      onem2m.core.get(`${deviceSrn}/AI/la`),
    ]);

    const [diResponse, diFirstReceive, diLastReceive] = await Promise.all([
      onem2m.fetchAllOnem2mData(
        `${deviceSrn}/DI`,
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
          const parsed = cinList.map(cin => {
            const data = bluesen.parseDigitalHexString(
              cin.con,
              bluesen.ADS.define.ValidateSchema.DI.rawSchema
            )
            const filtered = socketJwt.filterDataByPermissions(data, req.user.userPermissions)
            return {
              dt: onem2m.parseDateTime(cin.lt),
              data: filtered
            }
          });
          return [...accumulated, ...parsed];
        }
      ),
      onem2m.core.get(`${deviceSrn}/DI/ol`),
      onem2m.core.get(`${deviceSrn}/DI/la`),
    ]);

    if (aiResponse.err || aiFirstReceive.err || aiLastReceive.err ||
      diResponse.err || diFirstReceive.err || diLastReceive.err) {
      throw ERROR_CODES.GET_LIST_AI_DI_FAIL;
    }

    if (mode === 'download') {
      const downloadService = new DownloadService();

      const schema = {
        dt: 'string',
        i5_ph_val: 'number',
        i5_cl_val: 'number',
        i5_tu_val: 'number',
        i5_ec_val: 'number',
        i5_water_temp_val: 'number',
        flowmeter_inst_val: 'number',
        flowmeter_accum_val: 'number',
        evalve_openrate_val: 'number',
        pipe_pressure_val: 'number',
        ctrlbox_temp_val: 'number',
        driving_emission_val: 'number',
        step1_emission_val: 'number',
        step2_emission_val: 'number',
        step3_emission_val: 'number',
        step4_emission_val: 'number',
        step5_emission_val: 'number',
        cl_1hour_avr_val: 'number',
        cl_1hour_avr_th_val: 'number',
        tu_1hour_avr_val: 'number',
        tu_1hour_avr_th_val: 'number',
        ph_1hour_avr_val: 'number',
        ph_1hour_avr_lo_val: 'number',
        ph_1hour_avr_hi_val: 'number',
        ec_1hour_avr_val: 'number',
        ec_1hour_avr_lo_val: 'number',
        ec_1hour_avr_hi_val: 'number',
        power_monitor_stts: 'boolean',
        local_driving_stts: 'boolean',
        flowmeter_comm_stts: 'boolean',
        plc_comm_stts: 'boolean',
        i5_comm_stts: 'boolean',
        em_closure_sel_stts: 'boolean',
        time_driving_sel_stts: 'boolean',
        heater_driving_stts: 'boolean',
        fan_driving_stts: 'boolean',
        evalve_fclose_stts: 'boolean',
        evalve_fopen_stts: 'boolean',
        evalve_auto_stts: 'boolean',
        evalve_manual_stts: 'boolean',
        evalve_step_manual_stts: 'boolean',
        evalve_stop_stts: 'boolean',
        evalve_closing_stts: 'boolean',
        evalve_opening_stts: 'boolean',
        i5_sample_water_stts: 'boolean',
        i5_tu_cleaning_stts: 'boolean',
        i5_cl_cleaning_stts: 'boolean',
        cl_driving_stts: 'boolean',
        cl_select_stts: 'boolean',
        tu_driving_stts: 'boolean',
        tu_select_stts: 'boolean',
        ph_driving_stts: 'boolean',
        ph_select_stts: 'boolean',
        ec_driving_stts: 'boolean',
        ec_select_stts: 'boolean'
      };

      const keyToDescription = null;

      const dataLoader = async function* () {
        const combinedData = mergeAndFlattenTimeSeriesData(aiResponse, diResponse);

        const chunkSize = 1000;
        for (let i = 0; i < combinedData.length; i += chunkSize) {
          yield combinedData.slice(i, i + chunkSize);
        }
      };

      switch (format.toLowerCase()) {
        case 'xlsx':
          const columnSettings = {
            dt: { width: 14, alignment: { horizontal: 'center' } },
            i5_ph_val: { width: 9 },
            i5_cl_val: { width: 9 },
            i5_tu_val: { width: 9 },
            i5_ec_val: { width: 9 },
            i5_water_temp_val: { width: 17 },
            flowmeter_inst_val: { width: 17 },
            flowmeter_accum_val: { width: 19 },
            evalve_openrate_val: { width: 18 },
            pipe_pressure_val: { width: 16 },
            ctrlbox_temp_val: { width: 15 },
            driving_emission_val: { width: 18 },
            step1_emission_val: { width: 17 },
            step2_emission_val: { width: 17 },
            step3_emission_val: { width: 17 },
            step4_emission_val: { width: 17 },
            step5_emission_val: { width: 17 },
            cl_1hour_avr_val: { width: 14.5 },
            cl_1hour_avr_th_val: { width: 17 },
            tu_1hour_avr_val: { width: 14.5 },
            tu_1hour_avr_th_val: { width: 17 },
            ph_1hour_avr_val: { width: 15 },
            ph_1hour_avr_lo_val: { width: 17.5 },
            ph_1hour_avr_hi_val: { width: 17.5 },
            ec_1hour_avr_val: { width: 15 },
            ec_1hour_avr_lo_val: { width: 17.5 },
            ec_1hour_avr_hi_val: { width: 17.5 },
            power_monitor_stts: { width: 17.5 },
            local_driving_stts: { width: 15.5 },
            flowmeter_comm_stts: { width: 20 },
            plc_comm_stts: { width: 13 },
            i5_comm_stts: { width: 13 },
            em_closure_sel_stts: { width: 17.5 },
            time_driving_sel_stts: { width: 19 },
            heater_driving_stts: { width: 17.5 },
            fan_driving_stts: { width: 15 },
            evalve_fclose_stts: { width: 17 },
            evalve_fopen_stts: { width: 16.5 },
            evalve_auto_stts: { width: 15 },
            evalve_manual_stts: { width: 17 },
            evalve_step_manual_stts: { width: 22 },
            evalve_stop_stts: { width: 14.5 },
            evalve_closing_stts: { width: 17 },
            evalve_opening_stts: { width: 18 },
            i5_sample_water_stts: { width: 18.5 },
            i5_tu_cleaning_stts: { width: 17 },
            i5_cl_cleaning_stts: { width: 17 },
            cl_driving_stts: { width: 14.5 },
            cl_select_stts: { width: 13 },
            tu_driving_stts: { width: 14.5 },
            tu_select_stts: { width: 13 },
            ph_driving_stts: { width: 14.5 },
            ph_select_stts: { width: 13 },
            ec_driving_stts: { width: 14.5 },
            ec_select_stts: { width: 13 }
          };

          await downloadService.downloadExcelStream({
            dataIterator: dataLoader(),
            schema,
            fileName: `${start ? dateUtil.format(start, '%y%m%d_%H%M') : ''}~${end ? dateUtil.format(end, '%y%m%d_%H%M') : ''} ${deviceSrn} 장치 데이터`,
            sheetName: '장치_데이터',
            res,
            keyToDescription,
            styleCallbacks: {
              column: (columnKey, columnIndex) => {
                const setting = columnSettings[columnKey];
                if (setting) {
                  return {
                    width: setting.width,
                    alignment: setting.alignment
                  };
                }
                return null;
              },
              cell: (cellValue, rowIndex, colIndex, rowData) => {
                if (rowData.status !== 0 && schema[Object.keys(schema)[colIndex - 1]] === 'value') {
                  return {
                    font: { color: { argb: 'FFFF0000' } }
                  };
                }
                return null;
              }
            }
          });
          break;

        case 'csv':
          await downloadService.downloadCSVStream({
            dataIterator: dataLoader(),
            schema,
            fileName: `${deviceSrn}_AIDI_Data`,
            res,
            keyToDescription
          });
          break;

        case 'json':
          await downloadService.downloadJSONStream({
            dataIterator: dataLoader(),
            schema,
            fileName: `${deviceSrn}_AIDI_Data`,
            res,
            keyToDescription,
            pretty: true
          });
          break;

        default:
          throw ERROR_CODES.UNEXPECTED_ERROR;
      }
      return;
    }

    return res.success(
      SUCCESS_CODE.LIST_AIDI,
      {
        ai: {
          data: aiResponse,
          limitRange: {
            start: onem2m.parseDateTime(aiFirstReceive['m2m:cin'].lt),
            end: onem2m.parseDateTime(aiLastReceive['m2m:cin'].lt),
          }
        },
        di: {
          data: diResponse,
          limitRange: {
            start: onem2m.parseDateTime(diFirstReceive['m2m:cin'].lt),
            end: onem2m.parseDateTime(diLastReceive['m2m:cin'].lt),
          }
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
  getAIDI,
};