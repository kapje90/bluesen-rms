const { v4: uuidv4 } = require('uuid');

const config = require('../../../../config')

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
        console.error('Broadcast subscription error:', err);
        return;
      }
      this.connected = true;
    });

    this.mqtt.on('message', (topic, message) => {
      if(!topic.startsWith(`${this.BASE_TOPIC}`)) return;

      try {
        const broadcast = JSON.parse(message.toString());
        
        // 자신이 보낸 메시지는 무시
        if (broadcast.processId === this.processId) {
          return;
        }

        // 브로드캐스트 메시지 처리
        this.handleBroadcast(broadcast);
      } catch (error) {
        console.error('Error processing broadcast message:', error);
      }
    });
  }

  handleBroadcast(broadcast) {
    const { type, room, event, args, namespace = '/' } = broadcast;

    // 네임스페이스 선택
    const nsp = this.io.of(namespace);

    // 브로드캐스트 타입에 따라 처리
    switch (type) {
      case 'all':
        nsp.emit(event, ...args);
        break;
      case 'room':
        nsp.to(room).emit(event, ...args);
        break;
      case 'except':
        nsp.except(room).emit(event, ...args);
        break;
      default:
        console.warn(`Unknown broadcast type: ${type}`);
    }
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