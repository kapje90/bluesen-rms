const define = require('./define');
const request = require('./request');

/**
 * 
 * @param {string} ae 
 * @param {string | Object} param 
 * @param {string | null} requestId
 * @param {string | null} origin
 * @returns {Promise<any>}
 */
const get = (ae, param = {}, requestId = null, origin = null) => {
  const url = `${define.BASE_URL}${ae ? '/' + ae : ''}${define.objectToUrlParams(param)}`;
  return request(url, 'GET', requestId, origin);
};

module.exports = get;