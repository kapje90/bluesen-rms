const cookie = require('cookie');
const logger = require('../../../../logger');

/**
 * @param {import("socket.io").Socket} socket
 * @param {(err?: import("socket.io").ExtendedError | undefined) => void} next
 */
module.exports = (socket, next) => {
  try {
    socket.cookies = cookie.parse(socket.handshake.headers.cookie);
  }
  catch (err) {
    logger.info('socket cookie', socket.handshake.headers.cookie)
    logger.error(err)
  }

  next();
};