const config = require('../../../config');

/**
 * 성공 응답을 포맷팅하는 함수
 * @param {string} code 
 * @param {any} data 
 * @returns 
 */
const formatSuccess = (code, data) => ({
  state: "success",
  code,
  data,
  version: config.version,
});

/**
 * 에러 응답을 포맷팅하는 함수
 * @param {string} code 
 * @param {any} msg 
 * @returns 
 */
const formatError = (code, msg) => ({
  state: "error",
  code,
  msg,
  version: config.version,
});

module.exports = {
  formatSuccess,
  formatError,
};