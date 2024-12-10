const { Server } = require('socket.io');

const useMiddleware = require('./middleware');
const socketConnectionControl = require('./connect');

/**
 * 
 * @param {import("http").Server} server 
 * @param {import("../deviceCacheManager")} cache 
 */
module.exports = (server, cache) => {
  const io = new Server(server, { transports: ['websocket'] });

  useMiddleware(io);
  socketConnectionControl(io, cache);

  return io;
};