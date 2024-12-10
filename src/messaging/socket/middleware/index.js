const cookieParser = require('./cookie');
const ipParser = require('./ip');
const jwtProtected = require('./jwt');

/**
 * 
 * @param {import("socket.io").Server} io 
 */
module.exports = (io) => {
  io.use(cookieParser);
  io.use(ipParser);
  io.use(jwtProtected);
};