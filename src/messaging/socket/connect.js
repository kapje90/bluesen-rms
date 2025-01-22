const event = require('./event');
const { devConsoleLog } = require('../../../config');

/**
 * 
 * @param {import("socket.io").Server} io 
 * @param {import("../deviceCacheManager")} cache 
 */
const connection = (io, cache) => {
  io.on('connection', (socket) => {
    devConsoleLog(`${socket.ip} ${socket.user.id || '-'} WS conn ${socket.user.founder}`);

    socket.on('disconnect', () => {
      devConsoleLog(`${socket.ip} ${socket.user.id || '-'} WS disconn ${socket.user.founder}`);
    });

    event.onAllEvent(socket, cache);
  });
};

module.exports = connection;