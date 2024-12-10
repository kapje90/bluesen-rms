const define = require('./define');
const request = require('./request');

/**
 * 
 * @param {string} ae 
 * @param {any} data 
 * @param {string|Object} param 
 * @param {string|null} requestId
 * @param {string|null} origin
 */
const update = (ae, data, param = {}, requestId = null, origin = null) => {
    const url = `${define.BASE_URL}/${ae}${define.objectToUrlParams(param, { rcn: 1 })}`;
    return request(url, 'PUT', requestId, origin, null, data);
};

module.exports = update;