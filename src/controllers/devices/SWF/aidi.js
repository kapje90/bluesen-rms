const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const { dateUtil } = require('../../../utils/data');
const errors = require('../../../utils/response/errors');

const DeviceRepository = require('../../../core/repository/device');
const DownloadService = require('../../../core/service/download');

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
    'Device type is not SWF.'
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

// Helper for safe date stringification
const toValidDateISO = (d) => {
  if (!d) return undefined;
  const date = new Date(d);
  if (isNaN(date.getTime())) {
    logger.warn(`[toValidDateISO] Invalid Date input: ${d}`);
    return undefined;
  }
  return onem2m.stringfyDateTime(date);
};

const getLastAI = wrapAsyncDBController(async (req, res, next) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (!device) throw new errors.NotFoundError('Device not found');

    // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 강제 설정
    if (device.srn && device.srn.startsWith('SWF-')) {
      device.type_name = 'SWF';
    }

    if (device.type_name !== 'SWF')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const recive = await onem2m.core.get(`${deviceSrn}/AI/la`);
    if (recive.err) throw ERROR_CODES.GET_LAST_AI_FAIL;

    const parsed = bluesen.parseAnalogHexString(recive.con, bluesen.SWF.define.ValidateSchema.AI.rawSchema);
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

    if (!device) throw new errors.NotFoundError('Device not found');

    // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 강제 설정
    if (device.srn && device.srn.startsWith('SWF-')) {
      device.type_name = 'SWF';
    }

    if (device.type_name !== 'SWF')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const recive = await onem2m.core.get(`${deviceSrn}/DI/la`);
    if (recive.err) throw ERROR_CODES.GET_LAST_DI_FAIL;

    const parsed = bluesen.parseDigitalHexString(recive.con, bluesen.SWF.define.ValidateSchema.DI.rawSchema);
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
    logger.warn(`[getAI] Query Params:`, req.query);
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (!device) throw new errors.NotFoundError('Device not found');

    // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 강제 설정
    if (device.srn && device.srn.startsWith('SWF-')) {
      device.type_name = 'SWF';
    }

    if (device.type_name !== 'SWF')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const { start, end } = req.query;

    const ms = toValidDateISO(start);
    const us = toValidDateISO(end);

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
          const list = response['m2m:rsp']?.['m2m:cin'];
          return Array.isArray(list) ? list : (list ? [list] : []);
        },
        (accumulated, cinList) => {
          if (!Array.isArray(cinList)) return accumulated;
          const parsed = cinList.map(cin => {
            try {
              return {
                dt: onem2m.parseDateTime(cin.lt),
                data: bluesen.parseAnalogHexString(
                  cin.con,
                  bluesen.SWF.define.ValidateSchema.AI.rawSchema
                )
              };
            } catch (e) {
              logger.warn(`getAI map error`, e);
              return null;
            }
          }).filter(item => item !== null);
          return accumulated.concat(parsed);
        }
      ),
      onem2m.core.get(`${deviceSrn}/AI/ol`),
      onem2m.core.get(`${deviceSrn}/AI/la`),
    ]);
    if (aiResponse.err && aiResponse.err.status !== 404) logger.warn('[getAI] aiResponse Error:', aiResponse.err);
    if (firstRecive.err && firstRecive.err.status !== 404) logger.warn('[getAI] firstRecive Error:', firstRecive.err);
    if (lastRecive.err && lastRecive.err.status !== 404) logger.warn('[getAI] lastRecive Error:', lastRecive.err);

    if (aiResponse.err || firstRecive.err || lastRecive.err) {
      return res.success(
        SUCCESS_CODE.LIST_AI,
        {
          data: [],
          limitRange: {
            start: null,
            end: null
          }
        }
      );
    }

    return res.success(
      SUCCESS_CODE.LIST_AI,
      {
        data: aiResponse,
        limitRange: {
          start: onem2m.parseDateTime(firstRecive['m2m:cin']?.lt || ''),
          end: onem2m.parseDateTime(lastRecive['m2m:cin']?.lt || ''),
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
    logger.warn(`[getDI] Query Params:`, req.query);
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 강제 설정
    if (device.srn && device.srn.startsWith('SWF-')) {
      device.type_name = 'SWF';
    }

    if (device.type_name !== 'SWF')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const { start, end } = req.query;

    const ms = toValidDateISO(start);
    const us = toValidDateISO(end);

    const [aiResponse, firstRecive, lastRecive] = await Promise.all([
      onem2m.fetchAllOnem2mData(
        `${deviceSrn}/DI`,
        {
          rcn: 4,
          ty: 4,
          ms,
          us
        },
        (response) => {
          const list = response['m2m:rsp']?.['m2m:cin'];
          return Array.isArray(list) ? list : (list ? [list] : []);
        },
        (accumulated, cinList) => {
          if (!Array.isArray(cinList)) return accumulated;
          const parsed = cinList.map(cin => {
            try {
              return {
                dt: onem2m.parseDateTime(cin.lt),
                data: bluesen.parseDigitalHexString(
                  cin.con,
                  bluesen.SWF.define.ValidateSchema.DI.rawSchema
                )
              };
            } catch (e) {
              logger.warn(`getDI map error`, e);
              return null;
            }
          }).filter(item => item !== null);
          return accumulated.concat(parsed);
        }
      ),
      onem2m.core.get(`${deviceSrn}/DI/ol`),
      onem2m.core.get(`${deviceSrn}/DI/la`),
    ]);
    if (aiResponse.err && aiResponse.err.status !== 404) logger.warn('[getDI] aiResponse Error:', aiResponse.err);
    if (firstRecive.err && firstRecive.err.status !== 404) logger.warn('[getDI] firstRecive Error:', firstRecive.err);
    if (lastRecive.err && lastRecive.err.status !== 404) logger.warn('[getDI] lastRecive Error:', lastRecive.err);

    if (aiResponse.err || firstRecive.err || lastRecive.err) {
      return res.success(
        SUCCESS_CODE.LIST_DI,
        {
          data: [],
          limitRange: {
            start: null,
            end: null
          }
        }
      );
    }

    return res.success(
      SUCCESS_CODE.LIST_DI,
      {
        data: aiResponse,
        limitRange: {
          start: onem2m.parseDateTime(firstRecive['m2m:cin']?.lt || ''),
          end: onem2m.parseDateTime(lastRecive['m2m:cin']?.lt || ''),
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
    // Safety check for item.dt
    if (!item.dt || typeof item.dt.toISOString !== 'function') return;
    const timeStr = item.dt.toISOString();
    aiMap.set(timeStr, item.data);
    timeSet.add(timeStr);
  });

  diResponse.forEach(item => {
    // Safety check for item.dt
    if (!item.dt || typeof item.dt.toISOString !== 'function') return;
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
    logger.warn(`[getAIDI] Query Params:`, req.query);
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 강제 설정
    if (device.srn && device.srn.startsWith('SWF-')) {
      device.type_name = 'SWF';
    }

    if (device.type_name !== 'SWF')
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const { start, end, mode = 'api', format = 'xlsx' } = req.query;

    const ms = toValidDateISO(start);
    const us = toValidDateISO(end);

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
          const list = response['m2m:rsp']?.['m2m:cin'];
          return Array.isArray(list) ? list : (list ? [list] : []);
        },
        (accumulated, cinList) => {
          if (!Array.isArray(cinList)) return accumulated;
          const parsed = cinList.map(cin => {
            try {
              return {
                dt: onem2m.parseDateTime(cin.lt),
                data: bluesen.parseAnalogHexString(
                  cin.con,
                  bluesen.SWF.define.ValidateSchema.AI.rawSchema
                )
              };
            } catch (e) {
              logger.warn(`getAIDI AI map error`, e);
              return null;
            }
          }).filter(item => item !== null);
          return accumulated.concat(parsed);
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
          const list = response['m2m:rsp']?.['m2m:cin'];
          return Array.isArray(list) ? list : (list ? [list] : []);
        },
        (accumulated, cinList) => {
          if (!Array.isArray(cinList)) return accumulated;
          const parsed = cinList.map(cin => {
            try {
              return {
                dt: onem2m.parseDateTime(cin.lt),
                data: bluesen.parseDigitalHexString(
                  cin.con,
                  bluesen.SWF.define.ValidateSchema.DI.rawSchema
                )
              };
            } catch (e) {
              logger.warn(`getAIDI DI map error`, e);
              return null;
            }
          }).filter(item => item !== null);
          return accumulated.concat(parsed);
        }
      ),
      onem2m.core.get(`${deviceSrn}/DI/ol`),
      onem2m.core.get(`${deviceSrn}/DI/la`),
    ]);



    if (mode === 'download') {
      const downloadService = new DownloadService();

      const schema = {
        dt: 'string',
        ph_val: 'number',
        cl_val: 'number',
        tu_val: 'number',
        ec_val: 'number',
        watertemp_val: 'number',
        ph2_val: 'number',
        cl2_val: 'number',
        tu2_val: 'number',
        ec2_val: 'number',
        watertemp2_val: 'number',
        sensor1_cleaning_stts: 'boolean',
        sensor2_cleaning_stts: 'boolean',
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
            ph_val: { width: 9 },
            cl_val: { width: 9 },
            tu_val: { width: 9 },
            ec_val: { width: 9 },
            watertemp_val: { width: 14 },
            ph2_val: { width: 9 },
            cl2_val: { width: 9 },
            tu2_val: { width: 9 },
            ec2_val: { width: 9 },
            watertemp2_val: { width: 15 },
            sensor1_cleaning_stts: { width: 21 },
            sensor2_cleaning_stts: { width: 21 },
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
          data: aiResponse || [],
          limitRange: {
            start: onem2m.parseDateTime(aiFirstReceive && aiFirstReceive['m2m:cin']?.lt || ''),
            end: onem2m.parseDateTime(aiLastReceive && aiLastReceive['m2m:cin']?.lt || ''),
          }
        },
        di: {
          data: diResponse || [],
          limitRange: {
            start: onem2m.parseDateTime(diFirstReceive && diFirstReceive['m2m:cin']?.lt || ''),
            end: onem2m.parseDateTime(diLastReceive && diLastReceive['m2m:cin']?.lt || ''),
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