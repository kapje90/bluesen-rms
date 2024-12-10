const cookie = require('cookie');

/**
 * @param {import("socket.io").Socket} socket
 * @param {(err?: import("socket.io").ExtendedError | undefined) => void} next
 */
module.exports = (socket, next) => {
  try {
    socket.cookies = cookie.parse(socket.handshake.headers.cookie);
  }
  catch (err) {
    console.log('socket cookie', socket.handshake.headers.cookie)
    console.error(err)
  }

  next();
};