const event = require('./event');
const { devConsoleLog } = require('../../../config');

/**
 * 
 * @param {import("socket.io").Server} io 
 * @param {import("../deviceCacheManager")} cache 
 */
const connection = (io, cache) => {
  io.on('connection', (socket) => {
    devConsoleLog(`${socket.ip} - WS conn ${socket.user.founder} ${socket.user.id}`);

    socket.on('disconnect', () => {
      devConsoleLog(`${socket.ip} - WS disconn ${socket.user.founder} ${socket.user.id}`);
    });

    event.onAllEvent(socket, cache);
  });
};

module.exports = connection;