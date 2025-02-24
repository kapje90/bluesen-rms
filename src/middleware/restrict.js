const logger = require('../../logger');

const { wrapResponse, NewExpressResponse } = require('./asyncWrapper');
const { parseClientIpAndNormalized, parseIpAndPort } = require('../utils/ip');

/**
 * 여러 IP와 포트를 허용하는 미들웨어
 * @param {...string} allowedInputs - 허용할 IP 또는 IP:포트 문자열
 * @returns {function} Express 미들웨어 함수
 */
function allowOnly(...allowedInputs) {
  const allowedList = allowedInputs.map(input => parseIpAndPort(input)).filter(Boolean);

  if (allowedList.length === 0) {
    throw Error('No valid IP addresses or IP:port combinations provided to allowOnly')
  }

  /**
   * @param {express.Request} req 
   * @param {NewExpressResponse} res 
   * @param {express.NextFunction} next 
   */
  return (req, res, next) => {
    wrapResponse(res);
    const clientIp = parseClientIpAndNormalized(req);
    const clientPort = req.socket.remotePort;
    logger.info({clientIp, clientPort})

    const isAllowed = allowedList.some(({ ip, port }) =>
      (ip === '*' || ip === clientIp) && (port === '*' || port === clientPort)
    );

    if (isAllowed) {
      next();
    } else {
      logger.info("등장")
      res.status(403).error("ERR_MDD_RST_001", `Unacceptable IP:PORT: ${clientIp}:${clientPort}`);
    }
  };
}

module.exports = {
  allowOnly
};