const { v4: uuidv4 } = require('uuid');

const config = require('../../../../config');
const logger = require('../../../../logger');
const socketJwt = require('../../socket/middleware/jwt');

class SocketBroadcastClient {
  constructor() {
    this.BASE_TOPIC = `${config.onem2m.aeRn}/socketio/broadcast`;
    this.processId = uuidv4();
    this.connected = false;
  }

  /**
   * @param {import('mqtt').MqttClient} mqttClient 
   * @param {import('socket.io').Server} io 
   */
  connect(mqttClient, io) {
    this.mqtt = mqttClient;
    this.io = io;
    this.setupEventHandlers();
  }

  setupEventHandlers() {
    // 브로드캐스트 메시지 구독
    this.mqtt.subscribe(`${this.BASE_TOPIC}/#`, (err) => {
      if (err) {
        logger.error('Broadcast subscription error:', err);
        return;
      }
      this.connected = true;
    });

    this.mqtt.on('message', (topic, message) => {
      if (!topic.startsWith(`${this.BASE_TOPIC}`)) return;

      try {
        const broadcast = JSON.parse(message.toString());

        // 자신이 보낸 메시지는 무시
        if (broadcast.processId === this.processId) {
          return;
        }

        // 브로드캐스트 메시지 처리
        this.handleBroadcast(broadcast);
      } catch (error) {
        logger.error('Error processing broadcast message:', error);
      }
    });
  }

  handleBroadcast(broadcast) {
    const { type, room, event, args, namespace = '/' } = broadcast;
    const nsp = this.io.of(namespace);

    const emitWithPermissions = async (target, event, ...args) => {
      if (args[0]?.data) {
        const sockets = await target.fetchSockets();
        sockets.forEach(socket => {
          const filteredData = socketJwt.filterDataByPermissions(args[0].data, socket.user.permissions);
          if (filteredData !== null) {
            socket.emit(event, { ...args[0], data: filteredData });
          }
        });
      } else {
        target.emit(event, ...args);
      }
    };

    (async () => {
      try {
        switch (type) {
          case 'all':
            await emitWithPermissions(nsp, event, ...args);
            break;
          case 'room':
            await emitWithPermissions(nsp.to(room), event, ...args);
            break;
          case 'except':
            await emitWithPermissions(nsp.except(room), event, ...args);
            break;
          default:
            console.warn(`Unknown broadcast type: ${type}`);
        }
      } catch (error) {
        logger.error('Error in broadcast:', error);
      }
    })();
  }

  /**
   * 모든 클라이언트에 이벤트 전송
   */
  broadcast(event, ...args) {
    this._publish('all', null, '/', event, args);
  }

  /**
   * 특정 room의 모든 클라이언트에 이벤트 전송
   */
  broadcastToRoom(room, event, ...args) {
    this._publish('room', room, '/', event, args);
  }

  /**
   * 특정 namespace의 모든 클라이언트에 이벤트 전송
   */
  broadcastToNamespace(namespace, event, ...args) {
    this._publish('all', null, namespace, event, args);
  }

  /**
   * room을 제외한 모든 클라이언트에 이벤트 전송
   */
  broadcastExcept(room, event, ...args) {
    this._publish('except', room, '/', event, args);
  }

  _publish(type, room, namespace, event, args) {
    if (!this.connected) {
      console.warn('MQTT client not connected');
      return;
    }

    const broadcast = {
      processId: this.processId,
      type,
      room,
      namespace,
      event,
      args,
      timestamp: Date.now()
    };

    this.mqtt.publish(
      `${this.BASE_TOPIC}/${type}`,
      JSON.stringify(broadcast),
      { qos: 2 }
    );
  }
}

module.exports = new SocketBroadcastClient();