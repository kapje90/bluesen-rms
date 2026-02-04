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
  if (typeof hexString !== 'string') {
    logger.warn('parseDigitalHexString received invalid input', { type: typeof hexString, value: hexString });
    return {};
  }

  const result = {};
  const expectedLength = FIELD_ORDER.length * 2;
  const actualLength = hexString.length;

  // 부분 파싱 지원: 길이가 다르더라도 수신된 데이터만큼만 파싱
  if (actualLength !== expectedLength) {
    logger.warn('Partial DI data received', {
      expected: expectedLength,
      actual: actualLength,
      missing: expectedLength - actualLength
    });
  }

  // 실제 수신된 필드만 파싱
  const availableFields = Math.floor(actualLength / 2);
  const fieldsToParse = Math.min(availableFields, FIELD_ORDER.length);

  for (let i = 0; i < fieldsToParse; i++) {
    const byteValue = hexString.slice(i * 2, i * 2 + 2);

    if (byteValue === '**') {
      result[FIELD_ORDER[i]] = undefined;
      continue;
    }

    if (byteValue !== '00' && byteValue !== '01') {
      logger.warn(`Invalid byte value: ${byteValue} at index ${i} for field ${FIELD_ORDER[i]}`);
      result[FIELD_ORDER[i]] = undefined;
      continue;
    }

    result[FIELD_ORDER[i]] = byteValue === '01';
  }

  // 누락된 필드는 undefined로 설정
  for (let i = fieldsToParse; i < FIELD_ORDER.length; i++) {
    result[FIELD_ORDER[i]] = undefined;
  }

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
  if (typeof hexString === 'object' && hexString !== null) return hexString;

  if (typeof hexString !== 'string') {
    logger.warn('parseAnalogHexString received invalid input', { type: typeof hexString, value: hexString });
    return {};
  }

  const result = {};
  const expectedLength = FIELD_ORDER.stringLength;
  const actualLength = hexString.length;

  // 부분 파싱 지원: 길이가 다르더라도 수신된 데이터만큼만 파싱
  if (actualLength !== expectedLength) {
    logger.warn('Partial AI data received', {
      expected: expectedLength,
      actual: actualLength,
      difference: actualLength - expectedLength
    });
  }

  let currentPosition = 0;

  for (const field of FIELD_ORDER.fields) {
    const fieldLength = field.bytes * 2;
    const fieldEndPosition = currentPosition + fieldLength;

    // 수신된 데이터 범위를 벗어나면 중단
    if (currentPosition >= actualLength) {
      result[field.name] = null;
      continue;
    }

    // 필드 데이터가 일부만 수신된 경우
    if (fieldEndPosition > actualLength) {
      logger.warn(`Incomplete field data for ${field.name}: expected ${fieldLength} chars, got ${actualLength - currentPosition}`);
      result[field.name] = null;
      break; // 이후 필드도 파싱 불가능하므로 중단
    }

    const fieldHexString = hexString.slice(currentPosition, fieldEndPosition);
    const isMasked = fieldHexString === '*'.repeat(fieldLength);

    if (isMasked) {
      result[field.name] = null;
    } else {
      if (!/^[0-9A-Fa-f]+$/.test(fieldHexString)) {
        logger.warn(`Invalid hex value: ${fieldHexString} for field ${field.name}`);
        result[field.name] = null;
        currentPosition += fieldLength;
        continue;
      }

      try {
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
            logger.warn(`Unknown type: ${field.type} for field ${field.name}`);
            result[field.name] = null;
            currentPosition += fieldLength;
            continue;
        }

        result[field.name] = field.scale ? value / field.scale : value;
      } catch (error) {
        logger.warn(`Error parsing field ${field.name}: ${error.message}`);
        result[field.name] = null;
      }
    }

    currentPosition += fieldLength;
  }

  // 나머지 필드는 undefined로 설정
  for (const field of FIELD_ORDER.fields) {
    if (!(field.name in result)) {
      result[field.name] = null;
    }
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

  // SWF AI 디버깅 로그
  if (deviceType === 'SWF' && sub === 'AI') {
    logger.warn('parseHexString SWF AI 시작:', {
      deviceType,
      sub,
      conType: typeof con,
      conLength: typeof con === 'string' ? con.length : 'N/A',
      conPreview: typeof con === 'string' ? con.substring(0, 100) : con,
      hasValidation: !!validation,
      hasRawSchema: !!validation?.rawSchema
    });
  }

  let data = null;
  if (validation) {
    if (validation.rawSchema) {
      let tmp = null;
      if (validation.isDigital)
        tmp = parseDigitalHexString(con, validation.rawSchema);
      else
        tmp = parseAnalogHexString(con, validation.rawSchema);

      // SWF AI 디버깅 로그
      if (deviceType === 'SWF' && sub === 'AI') {
        logger.warn('parseHexString SWF AI 파싱 후:', {
          deviceType,
          sub,
          tmpType: typeof tmp,
          tmpKeys: tmp && typeof tmp === 'object' ? Object.keys(tmp) : [],
          tmpPreview: tmp && typeof tmp === 'object' ? JSON.stringify(tmp).substring(0, 200) : tmp
        });
      }

      try {
        Joi.assert(tmp, validation.humanSchema, { abortEarly: false });
        data = tmp;

        // SWF AI 디버깅 로그
        if (deviceType === 'SWF' && sub === 'AI') {
          logger.warn('parseHexString SWF AI validation 성공:', {
            deviceType,
            sub,
            dataKeys: data && typeof data === 'object' ? Object.keys(data) : []
          });
        }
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

          // SWF AI 디버깅 로그
          if (deviceType === 'SWF' && sub === 'AI') {
            logger.warn('parseHexString SWF AI validation 실패 후 처리:', {
              deviceType,
              sub,
              errorCount: errorDetails.length,
              dataKeys: data && typeof data === 'object' ? Object.keys(data) : [],
              dataPreview: data && typeof data === 'object' ? JSON.stringify(data).substring(0, 200) : data
            });
          }
        } else {
          // SWF AI 디버깅 로그
          if (deviceType === 'SWF' && sub === 'AI') {
            logger.warn('parseHexString SWF AI validation 실패, data는 null:', {
              deviceType,
              sub,
              isErrKeySetNull,
              hasTmp: !!tmp
            });
          }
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