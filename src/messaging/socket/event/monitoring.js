const {
  getCpuInfo,
  getMemoryUsage,
  getDiskUsage,
  getNetworkInfo,
  getSystemUptime,
  getProcessInfo,
  getLoadAverage,
} = require('system-monitoring');
const logger = require('../../../../logger');
const RmsRolesRepository = require('../../../core/repository/roles');

class MonitoringSubscriptionManager {
  constructor() {
    this.subscribers = new Set();
    this.metricsInterval = null;
  }

  /**
   * 
   * @param {import("socket.io").Socket} socket 
   */
  addSubscriber(socket) {
    this.subscribers.add(socket);

    if (this.subscribers.size === 1) {
      this.startMetricsCollection();
    }
  }

  /**
   * 
   * @param {import("socket.io").Socket} socket 
   */
  removeSubscriber(socket) {
    this.subscribers.delete(socket);

    if (this.subscribers.size === 0) {
      this.stopMetricsCollection();
    }
  }

  async collectAndEmitMetrics() {
    try {
      const metrics = {
        cpu: await getCpuInfo(),
        memory: await getMemoryUsage(),
        disk: getDiskUsage(),
        network: await getNetworkInfo(),
        uptime: getSystemUptime(),
        process: await getProcessInfo(),
        loadAverage: getLoadAverage(),
        timestamp: new Date().toISOString()
      };

      for (const socket of this.subscribers) {
        socket.emit('metrics', metrics);
      }
    } catch (error) {
      logger.error('Error collecting metrics:', error);
      for (const socket of this.subscribers) {
        socket.emit('metrics_error', { message: 'Failed to collect metrics' });
      }
    }
  }

  startMetricsCollection() {
    if (!this.metricsInterval) {
      this.collectAndEmitMetrics();
      this.metricsInterval = setInterval(() => {
        this.collectAndEmitMetrics();
      }, 1000);
    }
  }

  stopMetricsCollection() {
    if (this.metricsInterval) {
      clearInterval(this.metricsInterval);
      this.metricsInterval = null;
    }
  }
}

const subscriptionManager = new MonitoringSubscriptionManager();


/**
 * 
 * @param {import("socket.io").Socket} socket 
 */
const onMonitoring = (socket) => {
  socket.on('subscribe-monitoring', () => {
    if (socket.user.role !== RmsRolesRepository.nameToIdx["SUPER_ADMIN"]) {
      logger.error(`${socket.ip} - WS subscribe-monitoring-fail ${socket.user.founder} ${socket.user.id} ${socket.user.role}`);
      return;
    }

    logger.info(`${socket.ip} - WS subscribe-monitoring ${socket.user.founder} ${socket.user.id}`);
    subscriptionManager.addSubscriber(socket);

    socket.emit('subscription_success', {
      message: 'Successfully subscribed to monitoring'
    });
  });


  socket.on('unsubscribe-monitoring', () => {
    logger.debug(`${socket.ip} - WS unsubscribe-monitoring ${socket.user.founder} ${socket.user.id}`);
    subscriptionManager.removeSubscriber(socket);
  });

  socket.on('disconnect', () => {
    subscriptionManager.removeSubscriber(socket);
  });
};

module.exports = {
  onMonitoring
};