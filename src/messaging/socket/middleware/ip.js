const ipUtils = require("../../../utils/ip")

/**
 * @param {import("socket.io").Socket} socket
 * @param {(err?: import("socket.io").ExtendedError | undefined) => void} next
 */
module.exports = (socket, next) => {
  const ip = ipUtils.parseClientIp(socket)

  socket.ip = ip;
  next();
};