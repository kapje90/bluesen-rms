const axios = require('axios');
const { v4: uuidv4 } = require('uuid');

const config = require('../../../../config');
const define = require('./define');

/**
 * 
 * @param {string} url 
 * @param {define.Method} method 
 * @param {define.ResourceType | null} [ty=null]
 * @param {string | null} [requestId=null]
 * @param {string | null} [origin=null] 
 * @param {any | null} [json=null]
 * @returns {Promise<{err: {status: number, data: any}}|{}>}
 */
const request = async (url, method, requestId = null, origin = null, ty = null, json = null) => {
  if (!define.ALLOW_METHOD.has(method))
    throw new Error(`Unacceptable "method" parameter value : ${method}`);

  if (ty !== null && !define.ALLOW_RESOURCE_TYPE.has(ty))
    throw new Error(`Unacceptable "ty" parameter value : ${ty}`);

  let ct = 'application/json';
  if (ty !== null) {
    ct += `;ty=${ty}`;
  }

  if (requestId === null)
    requestId = `RI-${uuidv4()}`;

  if (origin === null)
    origin = `S${config.onem2m.aeRn}`;

  const option = {
    url: url,
    method: method,
    headers: {
      Accept: 'application/json',
      'X-M2M-RI': requestId,
      'X-M2M-Origin': origin,
      'Content-Type': ct,
    }
  };

  if (json !== null) {
    option.data = JSON.stringify(json);
  }

  return await new Promise((resolve, _) => {
    axios(option)
      .then(response => {
        resolve(response.data);
      })
      .catch(error => {
        if (error.response) {
          resolve({
            err: {
              status: error.response.status,
              data: error.response.data,
            }
          });
        }
        else {
          console.error(`[OneM2M Request Fail] ${option.method} ${option.url} - ${error.code}`, error);
          resolve({
            err: {
              data: error.code
            }
          });
        }
      });
  });
};

module.exports = request;