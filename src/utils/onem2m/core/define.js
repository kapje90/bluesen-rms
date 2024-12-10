const config = require('../../../../config');

const BASE_URL = `${config.onem2m.url}:${config.onem2m.port}/${config.onem2m.csebase}`;

const ALLOW_METHOD = Object.freeze(new Set(['POST', 'GET', 'PUT', "DELETE"]));
const ALLOW_RESOURCE_TYPE = Object.freeze(new Set([1, 2, 3, 4, 5, 9, 15, 16, 23, 24, 28, 29, 30]));
const RESULT_CONTENT = Object.freeze(new Set([0, 1, 2, 3, 4, 5, 6, 7]));

/**
 * @param {string | Object} param
 * @param {Object} [defaultValues={}]
 * @returns {string}
 */
const objectToUrlParams = (param = {}, defaultValues = {}) => {
  if (typeof param === 'string') {
    return param.startsWith('?') ? param : `?${param}`;
  }

  const mergedParam = { ...defaultValues, ...param };
  if (Object.keys(mergedParam).length === 0) return '';

  const searchParams = new URLSearchParams();

  Object.entries(mergedParam).forEach(([key, value]) => {
    if (value !== undefined && value !== null) {
      if (Array.isArray(value)) {
        value.forEach(item => searchParams.append(key, item.toString()));
      } else {
        searchParams.append(key, value.toString());
      }
    }
  });

  return `?${searchParams.toString()}`;
};

/**
 * @typedef {"POST"|"GET"|"PUT"|"DELETE"} Method
 */

/**
 * @typedef {1|2|3|4|5|9|15|16|23|24|28|29|30} ResourceType
 */

/**
 * @typedef {0|1|2|3|4|5|6|7} ResultContent
 */

module.exports = {
  BASE_URL,
  ALLOW_METHOD,
  ALLOW_RESOURCE_TYPE,
  RESULT_CONTENT,
  /**
   * @type {Method}
   */
  Method: null,
  /**
   * @type {ResourceType}
   */
  ResourceType: null,
  /**
   * @type {ResultContent}
   */
  ResultContent: null,
  objectToUrlParams,
};