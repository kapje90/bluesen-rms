const define = require('./define');
const request = require('./request');

/**
 * 
 * @param {string} ae 
 * @param {string|Object} param 
 * @param {string|null} requestId
 * @param {string|null} origin
 * @returns {Promise<{err: {status: number, data: any}}|{}>}
 */
const remove = (ae, param = {}, requestId = null, origin = null) => {
  let defaultParam = {};
  if (ae.indexOf('/la', ae.length - 4) === -1)
    defaultParam.rcn = 1;

  const url = `${define.BASE_URL}/${ae}${define.objectToUrlParams(param, defaultParam)}`;
  return request(url, 'DELETE', requestId, origin);

};

module.exports = remove;