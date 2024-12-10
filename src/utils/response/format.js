/**
 * 성공 응답을 포맷팅하는 함수
 * @param {string} code 
 * @param {any} data 
 * @returns 
 */
const formatSuccess = (code, data) => ({
  state: "success",
  code,
  data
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
  msg
});

module.exports = {
  formatSuccess,
  formatError,
}