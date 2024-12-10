const Joi = require('joi');

const config = require('../../../config');
const ADS = require('./ads');

const OMEN2M_TOPIC = `/oneM2M/req/+/${config.onem2m.aeRn}/json`;

const isOmem2mTopic = (topic) => topic.startsWith('/oneM2M/req');

const REQUIRED_SUBSCRIPTION_LIST = {
  ADS: ADS.define.REQUIRED_SUBSCRIPTION_LIST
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
    console.error('Invalid hex string length : ', hexString.length, FIELD_ORDER.length * 2);
    return result;
  }

  FIELD_ORDER.forEach((field, index) => {
    const byteValue = hexString.slice(index * 2, index * 2 + 2);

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
  const result = {};
  if (/^[0-9A-Fa-f]+$/.test(hexString) && hexString.length === FIELD_ORDER.stringLength) {
    const buffer = Buffer.from(hexString, 'hex');
    let offset = 0;

    for (const field of FIELD_ORDER.fields) {
      let value;

      switch (field.type) {
        case 'UINT8':
          value = buffer.readUInt8(offset);
          break;
        case 'UINT16':
          value = buffer.readUInt16BE(offset);
          break;
        case 'UINT32':
          value = buffer.readUInt32BE(offset);
          break;
        case 'INT16':
          value = buffer.readInt16BE(offset);
          break;
        default:
          throw new Error(`Unknown type: ${field.type}`);
      }

      result[field.name] = field.scale ? value / field.scale : value;
      offset += field.bytes;
    }

    return result;
  }

  console.error('Invalid hex string length : ', hexString.length, FIELD_ORDER.stringLength);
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

  for (const field of FIELD_ORDER.fields) {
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
    offset += field.bytes;
  }

  return buffer.toString('hex');
};

/**
 * 
 * @param {Date} date 
 * @returns 
 */
const dateObjToDateStr = (date) => {
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, '0')}${String(date.getUTCDate()).padStart(2, '0')}`;
};

/**
 * Date 객체를 YYYYMMDDHHMMSS 형식의 문자열로 변환합니다.
 * @param {Date} date - 변환할 Date 객체
 * @returns {string} YYYYMMDDHHMMSS 형식의 문자열
 */
const dateObjToDateTimeStr = (date) => date.toISOString().replace(/[-:T.Z]/g, '').slice(0, 14);


/**
 * 
 * @param {string} deviceType 
 * @param {string} sub 
 * @param {Object} con 
 * @returns {Object|null}
 */
const parseHexString = (deviceType, sub, con) => {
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
        Joi.assert(tmp, validation.humanSchema);
        data = tmp;
      } catch (err) { console.error(err); }

    }
    else {
      try {
        Joi.assert(con, validation);
        data = con;
      } catch (err) { console.error(err); }
    }
  }

  return data;
};

module.exports = {
  ADS,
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
  alarmMonitor: require('./alarm'),
  ae: require('./ae'),
};