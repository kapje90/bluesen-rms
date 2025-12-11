const logger = require('../../logger');

/**
 * 입력받은 배열은 크기만큼 잘라서 청크 분할
 * @param {Array} array 
 * @param {number} size 
 * @returns 
 */
const chunk = (array, size) => {
  const chunked = [];
  for (let i = 0; i < array.length; i += size) {
    chunked.push(array.slice(i, i + size));
  }
  return chunked;
};

/**
 * 밀리세컨드 만큼 딜레이
 * @param {number} ms milliseconds
 * @returns 
 */
const delay = (ms) => {
  return new Promise(resolve => setTimeout(resolve, ms));
};

/**
 * 
 * @param {Array<number>} a 
 * @param {Array<number>} b 
 * @returns 
 */
const containsAll = (a, b) => {
  if (a.length <= 4) {
    return b.every(elementB => a.includes(elementB));
  }
  if (a.length * 4 < b.length) {
    return b.every(elementB => a.some(elementA => elementA === elementB));
  } else {
    const setA = new Set(a);
    return b.every(element => setA.has(element));
  }
};

/**
 * 
 * @param {Object} obj 
 * @returns 
 */
const cleanObj = (obj) => Object.fromEntries(
  Object.entries(obj).filter(([_, value]) => value !== undefined)
);

/**
 * 
 * @param {string} str 
 * @returns 
 */
const toTitleCase = (str) => str.replace(/\b\w+/g, (word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase());

const dateUtil = {
  /**
   * Date 인스턴스의 날짜/시간을 조작하는 함수
   * @param {Date} date - 기준이 되는 Date 인스턴스
   * @param {number} [years=0] - 더하거나 뺄 년수
   * @param {number} [months=0] - 더하거나 뺄 월수
   * @param {number} [days=0] - 더하거나 뺄 일수
   * @param {number} [hours=0] - 더하거나 뺄 시간
   * @param {number} [minutes=0] - 더하거나 뺄 분
   * @param {number} [seconds=0] - 더하거나 뺄 초
   * @param {number} [milliseconds=0] - 더하거나 뺄 밀리초
   * @returns {Date} 새로운 Date 인스턴스
   */
  adjust: (date, years = 0, months = 0, days = 0, hours = 0, minutes = 0, seconds = 0, milliseconds = 0) => {
    const newDate = new Date(date);

    if (years) newDate.setFullYear(newDate.getFullYear() + years);
    if (months) newDate.setMonth(newDate.getMonth() + months);
    if (days) newDate.setDate(newDate.getDate() + days);
    if (hours) newDate.setHours(newDate.getHours() + hours);
    if (minutes) newDate.setMinutes(newDate.getMinutes() + minutes);
    if (seconds) newDate.setSeconds(newDate.getSeconds() + seconds);
    if (milliseconds) newDate.setMilliseconds(newDate.getMilliseconds() + milliseconds);

    return newDate;
  },

  /**
   * Date 인스턴스를 지정된 형식의 문자열로 변환
   * @param {Date} date - 변환할 Date 인스턴스
   * @param {string} format - 변환 형식 문자열
   * @returns {string} 포맷팅된 문자열
   */
  format: (date, format) => {
    const formatMap = {
      '%Y': date.getFullYear().toString(),
      '%m': (date.getMonth() + 1).toString().padStart(2, '0'),
      '%d': date.getDate().toString().padStart(2, '0'),
      '%H': date.getHours().toString().padStart(2, '0'),
      '%M': date.getMinutes().toString().padStart(2, '0'),
      '%S': date.getSeconds().toString().padStart(2, '0'),
      '%f': date.getMilliseconds().toString().padStart(3, '0'),
      // 추가적인 포맷 지원을 위한 확장 가능
      '%y': date.getFullYear().toString().slice(-2),
      '%I': (date.getHours() % 12 || 12).toString().padStart(2, '0'),
      '%p': date.getHours() < 12 ? 'AM' : 'PM'
    };

    return Object.entries(formatMap).reduce((str, [pattern, value]) => {
      return str.replace(new RegExp(pattern, 'g'), value);
    }, format);
  },

  /**
   * 현재 시간을 micro 단위까지 포함한 ISO String을 리턴
   * @returns {string} 포맷팅된 문자열
   */
  getPreciseISOString: () => {
    const date = new Date();
    const isoString = date.toISOString();
    const nanos = process.hrtime.bigint() % 1000000000n;
    const microseconds = (Number(nanos) / 1000).toFixed(0).padStart(6, '0').slice(0, 5);
    return isoString.slice(0, -5) + microseconds + 'Z';
  },

  getTodayDate: () => {
    const now = new Date(); // TODO: 사용자한테서 타임존값을 받아야함
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
  }
};

const dataTransformer = {
  _utils: {
    /**
     * 
     * @param {Date|string} date
     * @returns {string}
     */
    formatDate: (date) => {
      const dateObj = new Date(date);
      if (isNaN(dateObj)) return '';

      return dateUtil.format(dateObj, '%Y년 %m월 %d일');
    },

    /**
     * 
     * @returns {string} 
     */
    getFileNameTimestamp: () => {
      const now = new Date();
      return dateUtil.format(now, '%Y년 %m월 %d일 %H시 %M분');
    }
  },
  transformJson: (jsonStr, format = 'string') => {
    if (!jsonStr) return format === 'object' ? {} : '';

    try {
      const jsonObj = typeof jsonStr === 'string' ? JSON.parse(jsonStr) : jsonStr;

      if (format === 'string') {
        return JSON.stringify(jsonObj);
      } else if (format === 'object') {
        return jsonObj;
      } else if (format === 'flat') {
        const result = {};
        const flatten = (obj, prefix = '') => {
          for (const key in obj) {
            const propName = prefix ? `${prefix}.${key}` : key;
            if (typeof obj[key] === 'object' && obj[key] !== null && !Array.isArray(obj[key])) {
              flatten(obj[key], propName);
            } else if (Array.isArray(obj[key])) {
              result[propName] = JSON.stringify(obj[key]);
            } else {
              result[propName] = obj[key];
            }
          }
        };
        flatten(jsonObj);
        return result;
      } else if (format === 'sheet') {
        return jsonObj;
      }
    } catch (e) {
      logger.error('dataTransformer.transformJson:', e);
      return format === 'object' ? {} : (jsonStr || '');
    }
  },

  transformRow: (row, schema, format) => {
    const transformed = {};

    for (const key in schema) {
      if (!row.hasOwnProperty(key)) continue;

      const fieldDef = schema[key];
      const type = typeof fieldDef === 'object' ? fieldDef.type : fieldDef;
      const options = typeof fieldDef === 'object' ? fieldDef : {};
      const value = row[key];

      if (type === 'bit') continue;

      if (type === 'json') {
        if (format === 'xlsx' || format === 'csv') {
          transformed[key] = dataTransformer.transformJson(value, options.format || 'string');
        } else {
          transformed[key] = dataTransformer.transformJson(value, options.format || 'object');
        }

        if (format === 'xlsx' && options.separate) {
          transformed[`_json_${key}`] = value;
        }
      } else if (type === 'date') {
        transformed[key] = dataTransformer._utils.formatDate(value);;
      } else {
        transformed[key] = value;
      }
    }

    return transformed;
  },

  extractJsonFields: (data, schema, keyToDescription = null) => {
    const jsonSheets = {};

    const jsonFields = Object.entries(schema)
      .filter(([key, def]) => {
        const type = typeof def === 'object' ? def.type : def;
        const options = typeof def === 'object' ? def : {};
        return type === 'json' && (typeof options === 'object' ? options.separate : false);
      })
      .map(([key]) => key);

    jsonFields.forEach(field => {
      let allKeys = new Set();
      const rows = [];

      data.forEach((row, rowIndex) => {
        if (!row[field]) return;

        const jsonData = dataTransformer.transformJson(row[field], 'object');
        if (typeof jsonData !== 'object') return;

        Object.keys(jsonData).forEach(key => allKeys.add(key));

        rows.push({
          _rowIndex: rowIndex,
          _parentId: row.id || `row_${rowIndex}`,
          ...jsonData
        });
      });

      let sheetName = field;
      if (keyToDescription && keyToDescription[field]) {
        sheetName = keyToDescription[field];
      }

      jsonSheets[field] = {
        name: sheetName,
        columns: Array.from(allKeys),
        rows
      };
    });

    return jsonSheets;
  },

  translateKeys: (data, keyToDescription) => {
    if (!keyToDescription) return data;

    return data.map(row => {
      const translatedRow = {};

      for (const key in row) {
        if (key.startsWith('_')) {
          translatedRow[key] = row[key];
          continue;
        }

        const translatedKey = keyToDescription[key] || key;
        translatedRow[translatedKey] = row[key];
      }

      return translatedRow;
    });
  }
};

const SIDO_PATTERNS = {
  '서울': ['서울특별시', '서울시', '서울'],
  '부산': ['부산광역시', '부산시', '부산'],
  '대구': ['대구광역시', '대구시', '대구'],
  '인천': ['인천광역시', '인천시', '인천'],
  '광주': ['광주광역시', '광주시', '광주'],
  '대전': ['대전광역시', '대전시', '대전'],
  '울산': ['울산광역시', '울산시', '울산'],
  '세종': ['세종특별자치시', '세종시', '세종'],

  '경기': ['경기도', '경기'],
  '강원': ['강원도', '강원'],
  '충북': ['충청북도', '충북'],
  '충남': ['충청남도', '충남'],
  '전북': ['전라북도', '전북'],
  '전남': ['전라남도', '전남'],
  '경북': ['경상북도', '경북'],
  '경남': ['경상남도', '경남'],
  '제주': ['제주특별자치도', '제주도', '제주']
};

function parseCity(address) {
  if (!address || typeof address !== 'string') {
    return null;
  }

  const cleanAddress = address.trim();
  for (const [sido, patterns] of Object.entries(SIDO_PATTERNS)) {
    for (const pattern of patterns) {
      if (cleanAddress.startsWith(pattern)) {
        return {
          sido: sido,
          originalPattern: pattern,
          restAddress: cleanAddress.slice(pattern.length).trim()
        };
      }
    }
  }

  return null;
}

const isEmail = (string) => {
  const Joi = require('joi');
  const schema = Joi.string().email();
  const { error } = schema.validate(string);
  return !error;
};

/**
 * 두 객체의 차이점을 추적하여 변경된 값을 반환하는 함수
 * 배열의 경우 내용을 비교하여 실제로 값이 다를 때만 변경된 것으로 간주
 * 
 * @param {Object} oldObj 
 * @param {Object} newObj 
 * @returns {Object}
 * @example
 * const oldData = {
 *     name: "John",
 *     age: 30,
 *     address: {
 *         street: "123 Main St",
 *         city: "Boston"
 *     },
 *     tags: ["user", "admin"]
 * };
 * 
 * const newData = {
 *     name: "John",
 *     age: 31,
 *     address: {
 *         street: "456 New St",
 *         city: "Boston"
 *     },
 *     tags: ["user", "admin"] // 내용은 같지만 다른 배열 인스턴스
 * }
 * 
 * console.log(trackChanges(oldData, newData));
 * // 출력:
 * {
 *     age: {
 *         oldValue: 30,
 *         newValue: 31
 *     },
 *     address: {
 *         street: {
 *             oldValue: "123 Main St",
 *             newValue: "456 New St"
 *         }
 *     }
 * }
 */
const trackChanges = (oldObj, newObj) => {
  // 둘 다 배열인 경우 배열 비교 로직 적용
  if (Array.isArray(oldObj) && Array.isArray(newObj)) {
    return compareArrays(oldObj, newObj);
  }

  const changes = {};
  const allKeys = new Set([...Object.keys(oldObj), ...Object.keys(newObj)]);
  
  for (const key of allKeys) {
    const oldValue = oldObj[key];
    const newValue = newObj[key];
    
    // 값이 같은지 확인
    if (!areValuesEqual(oldValue, newValue)) {
      // 두 값이 모두 객체인 경우 재귀적으로 비교
      if (
        typeof oldValue === 'object' && 
        typeof newValue === 'object' && 
        oldValue !== null && 
        newValue !== null
      ) {
        // 두 값이 모두 배열인 경우 배열 비교 로직 적용
        if (Array.isArray(oldValue) && Array.isArray(newValue)) {
          const arrayChanges = compareArrays(oldValue, newValue);
          if (Object.keys(arrayChanges).length > 0) {
            changes[key] = arrayChanges;
          }
        } else {
          // 일반 객체의 경우 기존 로직 적용
          const nestedChanges = trackChanges(oldValue, newValue);
          if (Object.keys(nestedChanges).length > 0) {
            changes[key] = nestedChanges;
          }
        }
      } else {
        changes[key] = {
          oldValue: oldValue,
          newValue: newValue
        };
      }
    }
  }
  
  return changes;
};

/**
 * 두 배열을 비교하여 추가/삭제된 요소를 반환하는 함수
 * 
 * @param {Array} oldArray 
 * @param {Array} newArray 
 * @returns {Object} 추가/삭제된 요소 정보
 */
const compareArrays = (oldArray, newArray) => {
  const result = {};
  
  // 삭제된 항목 파악
  const removed = oldArray.filter(item => 
    !newArray.some(newItem => areValuesEqual(item, newItem))
  );
  
  // 추가된 항목 파악
  const added = newArray.filter(item => 
    !oldArray.some(oldItem => areValuesEqual(item, oldItem))
  );
  
  // 변경된 항목이 있을 때만 결과에 추가
  if (removed.length > 0) {
    result.removed = removed;
  }
  
  if (added.length > 0) {
    result.added = added;
  }
  
  return result;
};

/**
 * 두 값이 동일한지 비교하는 함수
 * 배열의 경우 내용을 비교함
 * 
 * @param {any} a 첫 번째 값
 * @param {any} b 두 번째 값
 * @returns {boolean} 값이 동일한지 여부
 */
const areValuesEqual = (a, b) => {
  // 두 값이 모두 객체/배열인 경우
  if (
    typeof a === 'object' && a !== null &&
    typeof b === 'object' && b !== null
  ) {
    // 하나만 배열이면 다른 값
    if (Array.isArray(a) !== Array.isArray(b)) return false;
    
    // 둘 다 배열이면 길이와 내용 비교 (단순 비교)
    if (Array.isArray(a)) {
      if (a.length !== b.length) return false;
      
      // 기본 타입만 비교 (객체/배열은 참조 비교)
      for (let i = 0; i < a.length; i++) {
        if (typeof a[i] !== 'object' && typeof b[i] !== 'object') {
          if (!Object.is(a[i], b[i])) return false;
        } else {
          // 객체/배열은 참조 비교 (깊은 비교를 하지 않음)
          if (a[i] !== b[i]) return false;
        }
      }
      return true;
    }
    
    // 둘 다 일반 객체인 경우 키 비교
    const keysA = Object.keys(a);
    const keysB = Object.keys(b);
    
    if (keysA.length !== keysB.length) return false;
    
    for (const key of keysA) {
      if (!keysB.includes(key)) return false;
      
      if (typeof a[key] !== 'object' && typeof b[key] !== 'object') {
        if (!Object.is(a[key], b[key])) return false;
      } else if (a[key] !== b[key]) {
        return false;
      }
    }
    
    return true;
  }
  
  // 기본 타입은 단순 비교
  return Object.is(a, b);
};

/**
 * HEX 색상 코드(#RRGGBB)를 ARGB 형식으로 변환
 * @param {string} hexColor - '#RRGGBB' 형식의 색상 코드
 * @param {number} alpha - 0-255 사이의 알파 값 (기본값: 255=불투명)
 * @returns {string} ARGB 형식의 색상 코드
 */
const hexToARGB = (hexColor, alpha = 255) => {
  // # 제거
  const hex = hexColor.replace('#', '');
  
  // 알파 채널 값을 16진수로 변환하고 앞에 추가
  const alphaHex = alpha.toString(16).padStart(2, '0').toUpperCase();
  
  return alphaHex + hex.toUpperCase();
}


/**
 * 두 객체가 같은지 비교하는 함수 (얕은 비교만)
 * @param {any} obj1 - 첫 번째 객체
 * @param {any} obj2 - 두 번째 객체
 * @returns {boolean} 두 객체가 같으면 true, 다르면 false
 */
const objectEquals = (obj1, obj2) => {
  // 같은 참조인 경우
  if (obj1 === obj2) {
    return true;
  }

  // null 또는 undefined 체크
  if (obj1 == null || obj2 == null) {
    return obj1 === obj2;
  }

  // 타입이 다른 경우
  if (typeof obj1 !== typeof obj2) {
    return false;
  }

  // primitive 타입인 경우
  if (typeof obj1 !== 'object') {
    return obj1 === obj2;
  }

  // 배열인 경우
  if (Array.isArray(obj1) && Array.isArray(obj2)) {
    if (obj1.length !== obj2.length) {
      return false;
    }
    for (let i = 0; i < obj1.length; i++) {
      if (obj1[i] !== obj2[i]) {
        return false;
      }
    }
    return true;
  }

  // 한쪽만 배열인 경우
  if (Array.isArray(obj1) || Array.isArray(obj2)) {
    return false;
  }

  // 객체인 경우 - 키 개수 비교
  const keys1 = Object.keys(obj1);
  const keys2 = Object.keys(obj2);

  if (keys1.length !== keys2.length) {
    return false;
  }

  // 각 키의 값 비교
  for (let key of keys1) {
    if (!obj2.hasOwnProperty(key) || obj1[key] !== obj2[key]) {
      return false;
    }
  }

  return true;
}

const popKey = (obj, key) => {
  const val = obj[key];
  delete obj[key];
  return val;
}

module.exports = {
  chunk,
  delay,
  containsAll,
  cleanObj,
  toTitleCase,
  dateUtil,
  dataTransformer,
  parseCity,
  isEmail,
  trackChanges,
  hexToARGB,
  objectEquals,
  popKey,
};