const Joi = require('joi');

const config = require('../../../config');
const logger = require('../../../logger');
const ADS = require('./ads');
const SWF = require('./swf');
const UCX = require('./ucx');

const OMEN2M_TOPIC = `/oneM2M/req/+/${config.onem2m.aeRn}/json`;

const isOmem2mTopic = (topic) => topic.startsWith('/oneM2M/req');

const REQUIRED_SUBSCRIPTION_LIST = {
  ADS: ADS.define.REQUIRED_SUBSCRIPTION_LIST,
  SWF: SWF.define.REQUIRED_SUBSCRIPTION_LIST,
  UCX: UCX.define.REQUIRED_SUBSCRIPTION_LIST,
};

/**
 * 디지털 헥사 문자열을 객체로 파싱합니다.
 * @param {string} hexString - 1바이트(2자리 헥사값)로 표현된 문자열
 * @param {Array<string>} FIELD_ORDER - 이와 매칭되는 키 리스트(순서 중요)
 * @returns {Object<string, boolean>}
 */
const parseDigitalHexString = (hexString, FIELD_ORDER) => {
  const result = {};
  if (hexString.length !== FIELD_ORDER.length * 2) {
    logger.error('Invalid hex string length : ', hexString.length, FIELD_ORDER.length * 2);
    return result;
  }

  FIELD_ORDER.forEach((field, index) => {
    const byteValue = hexString.slice(index * 2, index * 2 + 2);

    if (byteValue === '**') {
      result[field] = undefined;
      return;
    }

    if (byteValue !== '00' && byteValue !== '01') {
      throw new Error(`Invalid byte value: ${byteValue} at index ${index}`);
    }

    result[field] = byteValue === '01';
  });

  return result;
};

/**
 * 디지털 객체를 헥사 문자열로 직렬화합니다.
 * @param {Object<string, boolean>} object - 객체
 * @param {Array<string>} FIELD_ORDER - 이와 매칭되는 키 리스트(순서 중요)
 * @returns {string} - 1바이트(2자리 헥사값)로 표현된 문자열
 */
const serializeDigitalHexString = (object, FIELD_ORDER) => {
  return FIELD_ORDER.map(field =>
    object[field] === undefined || object[field] === null ? '**' :
      object[field] ? '01' : '00'
  ).join('');
};

/**
 * 
 * @param {string} hexString 
 * @param {{stringLength: number, fields: Array<{
 * name: string,
 * type: 'UNIT8'|'UNIT16'|'UNIT32'|'INT16',
 * bytes: number,
 * scale: number
 * }>}} FIELD_ORDER 
 * @returns {Object<string, number>}
 */
const parseAnalogHexString = (hexString, FIELD_ORDER) => {
  if (typeof value === 'object' && value !== null) return hexString;

  const result = {};
  if (hexString.length !== FIELD_ORDER.stringLength) {
    logger.error('Invalid hex string length : ', hexString.length, FIELD_ORDER.stringLength);
    return result;
  }

  let currentPosition = 0;

  for (const field of FIELD_ORDER.fields) {
    const fieldHexString = hexString.slice(currentPosition, currentPosition + field.bytes * 2);
    const isMasked = fieldHexString === '*'.repeat(field.bytes * 2);

    if (isMasked) {
      result[field.name] = undefined;
    } else {
      if (!/^[0-9A-Fa-f]+$/.test(fieldHexString)) {
        throw new Error(`Invalid hex value: ${fieldHexString} for field ${field.name}`);
      }

      const fieldBuffer = Buffer.from(fieldHexString, 'hex');
      let value;

      switch (field.type) {
        case 'UINT8':
          value = fieldBuffer.readUInt8(0);
          break;
        case 'UINT16':
          value = fieldBuffer.readUInt16BE(0);
          break;
        case 'UINT32':
          value = fieldBuffer.readUInt32BE(0);
          break;
        case 'INT16':
          value = fieldBuffer.readInt16BE(0);
          break;
        default:
          throw new Error(`Unknown type: ${field.type}`);
      }

      result[field.name] = field.scale ? value / field.scale : value;
    }

    currentPosition += field.bytes * 2;
  }

  return result;
};

/**
 * 아날로그 객체를 헥사 문자열로 직렬화합니다.
 * @param {Object<string, number>} object - 객체
 * @param {{stringLength: number, fields: Array<{
 * name: string,
 * type: 'UNIT8'|'UNIT16'|'UNIT32'|'INT16',
 * bytes: number,
 * scale: number
 * }>}} FIELD_ORDER 
 */
const serializeAnalogHexString = (object, FIELD_ORDER) => {
  const buffer = Buffer.alloc(FIELD_ORDER.stringLength / 2);
  let offset = 0;
  let result = '';

  for (const field of FIELD_ORDER.fields) {
    if (object[field.name] === undefined || object[field.name] === null) {
      result += '*'.repeat(field.bytes * 2);
      offset += field.bytes;
      continue;
    }

    const scaledValue = Math.round((object[field.name] || 0) * (field.scale || 1));

    switch (field.type) {
      case 'UINT8':
        buffer.writeUInt8(scaledValue, offset);
        break;
      case 'UINT16':
        buffer.writeUInt16BE(scaledValue, offset);
        break;
      case 'UINT32':
        buffer.writeUInt32BE(scaledValue, offset);
        break;
      case 'INT16':
        buffer.writeInt16BE(scaledValue, offset);
        break;
    }

    result += buffer.toString('hex', offset, offset + field.bytes);
    offset += field.bytes;
  }

  return result;
};


/**
 * 
 * @param {Date} date 
 * @returns 
 */
const dateObjToDateStr = (date) => {
  const year = String(date.getFullYear()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}${month}${day}`;
};

/**
 * Date 객체를 YYYYMMDDHHMMSS 형식의 문자열로 변환합니다.
 * @param {Date} date - 변환할 Date 객체
 * @returns {string} YYYYMMDDHHMMSS 형식의 문자열
 */
const dateObjToDateTimeStr = (date) => {
  const dateStr = dateObjToDateStr(date);
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${dateStr}${hh}${mm}${ss}`;
};

const dateStrToDateFormat = (str) => {
  return str.replace(
    /(\d{4})(\d{2})(\d{2})/,
    '$1-$2-$3'
  );
};

const dateTimeStrToDateObj = (str) => {
  return new Date(
    str.replace(
      /(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/,
      '$1-$2-$3T$4:$5:$6'
    )
  );
};


/**
 * 
 * @param {string} deviceType 
 * @param {string} sub 
 * @param {Object} con 
 * @param {boolean} isErrKeySetNull
 * @returns {Object|null}
 */
const parseHexString = (deviceType, sub, con, isErrKeySetNull = true) => {
  const validation = module.exports[deviceType]?.define?.ValidateSchema?.[sub];

  let data = null;
  if (validation) {
    if (validation.rawSchema) {
      let tmp = null;
      if (validation.isDigital)
        tmp = parseDigitalHexString(con, validation.rawSchema);
      else
        tmp = parseAnalogHexString(con, validation.rawSchema);

      try {
        Joi.assert(tmp, validation.humanSchema, { abortEarly: false });
        data = tmp;
      } catch (err) {
        logger.error('parseHexStringError1', { deviceType, sub, msg: err.message, err: err.stack });

        if (isErrKeySetNull && tmp) {
          const errorDetails = err.details || [];
          data = { ...tmp };

          errorDetails.forEach(detail => {
            const fieldPath = detail.path[0];
            if (fieldPath && data[fieldPath] !== undefined) {
              data[fieldPath] = null;
            }
          });
        }
      }
    }
    else {
      try {
        Joi.assert(con, validation, { abortEarly: false });
        data = con;
      } catch (err) {
        logger.error('parseHexStringError2', { deviceType, sub, msg: err.message, err: err.stack });

        if (isErrKeySetNull && typeof con === 'object') {
          const errorDetails = err.details || [];
          data = { ...con };

          errorDetails.forEach(detail => {
            const fieldPath = detail.path[0];
            if (fieldPath && data[fieldPath] !== undefined) {
              data[fieldPath] = null;
            }
          });
        }
      }
    }
  }

  return data;
};

module.exports = {
  ADS,
  SWF,
  UCX,
  P2: UCX,
  P3: UCX,
  OMEN2M_TOPIC,
  isOmem2mTopic,
  REQUIRED_SUBSCRIPTION_LIST,
  ...require('./utils'),
  parseDigitalHexString,
  serializeDigitalHexString,
  parseAnalogHexString,
  serializeAnalogHexString,
  parseHexString,
  dateObjToDateStr,
  dateObjToDateTimeStr,
  dateStrToDateFormat,
  dateTimeStrToDateObj,
  alarmMonitor: require('./alarm'),
  ae: require('./ae'),
  utils: require('./utils'),
};