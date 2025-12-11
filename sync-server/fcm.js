const NodeCache = require('node-cache');

const DeviceService = require('../src/core/service/device');
const SessionRepository = require('../src/core/repository/session');
const AlarmService = require('../src/core/service/alarm');
const AlarmHistoryRepository = require('../src/core/repository/alarmHistory');
const AlarmCountRepository = require('../src/core/repository/alarmCount');
const AlarmLevelRepository = require('../src/core/repository/alarmLevel');
const AlarmDataTypeRepository = require('../src/core/repository/alarmDataType');
const AlarmItemsRepository = require('../src/core/repository/alarmItems');
const AlarmItemTypeRepository = require('../src/core/repository/alarmItemType');
const AlarmTypeRepository = require('../src/core/repository/alarmType');
const { aeRn, mqtt } = require('../config/onem2m');
const { withConnection } = require('../config/db');
const { faviconUrl, SYNC_SERVER_DUPLICATED_TTL, SYNC_SERVER_DUPLICATED_CLEAN_PERIOD } = require('../config');
const logger = require('../logger');
const {
  getDeviceRoomId,
  getAlarmCountRoomId,
  getAlarmMonitoringRoomId,
  createDataResponse,
  SEND_EVENT_NAME,
  SEND_ALARM_COUND_NAME,
  SEND_ALARM_MONITORING_NAME,
} = require('../src/messaging/socket/event');

const { parseNotification } = require('../src/utils/bluesen');
const bluesen = require('../src/utils/bluesen');
const onem2m = require('../src/utils/onem2m');
const fcm = require('../src/utils/fcm');
const dataUtils = require('../src/utils/data');

const { OMEN2M_TOPIC, isOmem2mTopic } = require('../src/utils/bluesen');

const SOCKET_TOPIC = `${aeRn}/socketio/broadcast`;

const duplicateCheckCache = new NodeCache({
  stdTTL: SYNC_SERVER_DUPLICATED_TTL,
  checkperiod: SYNC_SERVER_DUPLICATED_CLEAN_PERIOD,
  useClones: false
});

const pendingRequests = new Map();

const executeOnce = (key, asyncFn) => {
  if (pendingRequests.has(key)) {
    logger.debug(`executeOnce reuse existing requests: ${key}`);
    return pendingRequests.get(key);
  }

  logger.debug(`executeOnce start a new request: ${key}`);
  const requestPromise = (async () => {
    try {
      const result = await asyncFn();
      return result;
    } finally {
      pendingRequests.delete(key);
    }
  })();

  pendingRequests.set(key, requestPromise);

  return requestPromise;
};


module.exports = {
  connected: false,
  mqtt: null,
  duplicateCheckCache,
  /**
   * @param {import('mqtt').MqttClient} client
   */
  subscribe: (client) => {
    client.subscribe(OMEN2M_TOPIC, { qos: mqtt.qos }, (err) => {
      if (err) {
        logger.error(`MQTT bluesen ${OMEN2M_TOPIC} subscript fail :`, err);
      }
      else {
        this.connected = true;
        this.mqtt = client;
        logger.info(`MQTT bluesen ${OMEN2M_TOPIC} subscribe successful`);
      }
    });
  },
  /**
   * @param {import('./stores/deviceStore')} deviceStore
   * @param {string} topic
   * @param {string} message
   */
  message: async (deviceStore, topic, message) => {
    if (!isOmem2mTopic(topic)) return;
    try {
      const msgJSON = JSON.parse(message.toString());
      const noti = parseNotification(topic, msgJSON);
      logger.debug('noti', noti);
      try {
        const device = await DeviceService.getBySrn(noti.aeId);

        if (device) {
          if (noti.net === bluesen.NET.UPDATE) {
            // 사용안함
          }
          else if (noti.net === bluesen.NET.DELETE) {
            // 사용안함
          }
          else if (noti.net === bluesen.NET.CREATE_CHILD) {
            // ContentInstance 생성일 경우
            if (noti.resourceType === 'cin') {
              const data = await processContentDataSend(device, noti.cnt, noti, noti.prn);
              if (data) {
                deviceStore.update(noti.aeId, noti.cnt, data);
              }
            }
            // Container 생성일 경우
            else if (noti.resourceType === 'cnt') {
              await dataUtils.delay(500);
              const sub = await processContainerSubscription(noti.aeId, noti.cnt, noti.rn);
              if (sub.err && sub.err.status !== 409) {
                logger.info('subscript failed : ', sub.err);
              }
              if (sub.err === undefined) {
                logger.info(`subscribe success, target: ${device.type_name}:${noti.aeId}${noti.cnt ? '/' : ''}${noti.cnt}/${noti.rn}`);
              }

              // if (!(sub.err && sub.err.status === 409)) {
              // await dataUtils.delay(50);
              await processFindDataAfterContainerSubscription(deviceStore, noti, device, noti.rn);

              // await dataUtils.delay(500);
              await processContainerCreation(deviceStore, device, noti);
              // }
            }
          }
          else if (noti.net === bluesen.NET.DELETE_CHILD) {
            // 사용안함
          }
        }
        else {
          logger.debug('device not found: ', noti);
        }
      } catch (error) {
        logger.error(error);
      }
    }
    catch (err) {
      logger.error(err);
    }
  }
};

const socketRoomEmit = (room, event, args) => {
  return new Promise((resolve, reject) => {
    if (!this.connected) {
      reject(new Error('Not connected to MQTT broker'));
      return;
    }

    const message = {
      processId: '12345',
      type: 'room',
      event,
      room,
      args,
      timestamp: Date.now()
    };

    this.mqtt.publish(
      `${SOCKET_TOPIC}/room`,
      JSON.stringify(message),
      (err) => {
        if (err) {
          reject(err);
        } else {
          resolve();
        }
      }
    );
  });
};

const processContainerCreation = async (deviceStore, device, noti) => {
  // CNT 목록을 한 번에 조회
  const cntListResponse = await onem2m.core.get(`${noti.aeId}/${noti.cnt}/${noti.rn}`, { rcn: 4, ty: 3 });
  logger.debug('processContainerCreation cntListResponse', `${noti.aeId}/${noti.cnt}/${noti.rn}`, { rcn: 4, ty: 3 }, cntListResponse);
  if (cntListResponse.err) {
    return;
  }

  const m2mRsp = cntListResponse['m2m:rsp'] || {};
  const containers = m2mRsp["m2m:cnt"] || [];

  // 각 CNT에 대해 구독이 없다면 구독 생성
  for (const container of containers) {
    const cnt = `${noti.cnt}/${noti.rn}`;
    const sub = await processContainerSubscription(noti.aeId, cnt, container.rn);
    if (!(sub.err && sub.err.status === 409)) {
      const newNoti = { ...noti, cnt, rn: container.rn };
      await processFindDataAfterContainerSubscription(deviceStore, newNoti, device, newNoti.rn);
    }
  }
};

const processContainerSubscription = async (srn, cnt, rn) => {
  const sub = await onem2m.core.create(
    23,
    `${srn}${cnt ? '/' : ''}${cnt}`,
    rn,
    {
      rn: bluesen.SUB_NAME,
      nu: bluesen.createNotiUrl(),
      net: bluesen.NET.CREATE_CHILD,
    }
  );

  return sub;
};

const processFindDataAfterContainerSubscription = async (cache, noti, device, cntRn) => {
  const recive = await onem2m.core.get(`${noti.aeId}${noti.cnt ? '/' : ''}${noti.cnt}/${noti.rn}/la`);
  logger.debug('processFindDataAfterContainerSubscription recive', `${noti.aeId}${noti.cnt ? '/' : ''}${noti.cnt}/${noti.rn}/la`, recive);
  if (recive.err) {
    logger.info(`processFindDataAfterContainerSubscription fail: ${noti.aeId}${noti.cnt ? '/' : ''}${noti.cnt}/${noti.rn}/la, ${recive.err.data}`);
    return;
  }
  const cinContent = recive["m2m:cin"];
  logger.debug('cinContent', cinContent);
  const newNoti = {
    aeId: noti.aeId,
    sur: `${noti.sur.split('/')[0]}/${noti.aeId}${noti.cnt ? '/' : ''}${noti.cnt}/${noti.rn}/${bluesen.SUB_NAME}`,
    net: bluesen.NET.CREATE_CHILD,
    cnt: `${noti.cnt}/${noti.rn}`,
    rn: cinContent?.rn,
    lbl: null,
    con: cinContent.con,
    st: cinContent.st,
    ct: cinContent.ct,
    lt: cinContent.lt,
    ri: cinContent.ri,
    resourceType: 'cin',
  };

  const data = await processContentDataSend(device, newNoti.cnt, newNoti, cntRn);
  if (data)
    cache.update(newNoti.aeId, newNoti.cnt, data);
};

/**
 * 
 * @param {import("mysql2/promise").PoolConnection} conn 
 * @param {Object} device 
 * @param {Object} body 
 * @param {string} cntRn 
 */
const processFCMNotification = async (device, body, cntRn) => {
  const tokenObjectList = await withConnection(async (conn) => {
    const sessionRep = new SessionRepository(conn);
    const prefix = body.con.alarm_item.includes('_') ? `${device.type_name}.` : '';
    return await sessionRep.findFCMTokensByDeviceSrnAndAlarmConfig(
      device.srn,
      body.con.alarm_level,
      `${prefix}${body.con.alarm_item}`
    );
  });
  const uIdxList = new Set();
  const tokens = tokenObjectList.reduce((filtered, option) => {
    if (option.fcm_activation && option.fcm_token) {
      filtered.push(option.fcm_token);
    }
    uIdxList.add(option.u_idx);
    return filtered;
  }, []);
  const sendResults = await fcm.sendFCMNotification(
    {
      title: `경보발생: ${body.con.alarm_occ_string}`,
      body: `지역: ${device.address}\n장치타입: ${device.type_name}\n레벨: ${body.con.alarm_level}`,
      imageUrl: faviconUrl,
      color: AlarmLevelRepository.levelToData[body.con.alarm_level]?.color ?? AlarmLevelRepository.DEFAULT_COLOR,
      sound: {
        url: AlarmLevelRepository.levelToData[body.con.alarm_level]?.sound,
      }
    },
    tokens
  );

  if (sendResults.tokensToDelete?.length) {
    withConnection(async (conn) => {
      const sessionRep = new SessionRepository(conn);
      await sessionRep.removeFCMTokens(sendResults.tokensToDelete);
    });
  }

  const sendCount = sendResults.initialResults?.map(value => value.tokens.length).reduce((acc, curr) => acc + curr, 0) || 0;
  logger.debug(`${device.type_name} ${device.srn} send:${sendCount} fail:${sendResults.finalFailedTokens?.length} deleted:${sendResults.tokensToDelete?.length}`);

  let is_event = false;
  if (AlarmItemsRepository[device.type_name].nameToData[body.con.alarm_item]?.type === AlarmItemTypeRepository.nameToIdx['Event']) {
    is_event = true;
  }

  const newSocketData = [{
    key: cntRn,
    deviceType: device.type_name,
    deviceTypeDescription: device.type_description,
    srn: device.srn,
    city: device.city,
    address: device.address,
    alarm_item: body.con.alarm_item,
    alarm_type: body.con.alarm_type,
    alarm_type_description: AlarmTypeRepository.nameToData[body.con.alarm_type]?.description ?? '',
    alarm_origin: is_event ? device.city : (AlarmItemsRepository[device.type_name].nameToData[body.con.alarm_item]?.type_name ?? ''),
    alarm_level: body.con.alarm_level,
    alarm_value: body.con.alarm_value,
    alarm_state: body.con.alarm_state,
    alarm_occ_string: body.con.alarm_occ_string,
    alarm_occ_time: body.con.alarm_occ_time,
    alarm_free_string: body.con.alarm_free_string,
    alarm_free_time: body.con.alarm_free_time,
    alarm_recog: false,
  }];

  for (const uIdx of uIdxList) {
    const roomId = getAlarmMonitoringRoomId(uIdx);
    socketRoomEmit(roomId, SEND_ALARM_MONITORING_NAME, [{ type: 'newAlarm', data: newSocketData }]);
  }
};

/**
 * 
 * @param {import("mysql2/promise").PoolConnection} conn 
 */
const processAlarmCounting = async (device, body, rn, dt) => {
  const alarmCountList = await withConnection(async (conn) => {
    const alarmCountRep = new AlarmCountRepository(conn);
    const prefix = body.con.alarm_item.includes('_') ? `${device.type_name}.` : '';
    await alarmCountRep.createByDeviceSrn(
      device.srn,
      rn,
      dt,
      body.con.alarm_level,
      `${prefix}${body.con.alarm_item}`
    );
    return await alarmCountRep.getAllCountByDeviceSrn(device.srn);
  });

  alarmCountList.forEach(value => {
    const roomId = getAlarmCountRoomId(value.idx);
    socketRoomEmit(roomId, SEND_ALARM_COUND_NAME, [value.alarmCount]);
  });
};

/**
 * 
 * @param {import("mysql2/promise").PoolConnection} conn 
 * @param {Object} device 
 * @param {string} sub 
 * @param {Object} body 
 * @param {string} [cntRn] 
 * @returns 
 */
const processADSDataSend = async (device, sub, body, cntRn = undefined) => {
  let data = null;
  if (sub.startsWith('Alarm/Setting')) {
    data = body.con;
  }
  else if (sub.startsWith('Alarm/Monitor')) {
    data = body.con;
    if (sub.endsWith('/recog')) {
      const subParts = sub.split('/');
      const createdDt = new Date(subParts[subParts.length - 2]);
      AlarmService.recog(device.srn, createdDt, data)
        .catch((err) => logger.error('recog fail', err));
    }
    else {
      if (data.alarm_state) {
        if (data.extra_info &&
          data.extra_info.action && (
            data.extra_info.action.recog || data.extra_info.action.recognition_time
          )
        ) {
          data = undefined;
        }
        else {
          processFCMNotification(device, body, cntRn ?? body.rn)
            .catch(() => logger.error('processFCMNotification fail', err));
          processAlarmCounting(device, body, cntRn ?? body.rn, onem2m.parseDateTime(body.lt))
            .then(() => logger.info('processAlarmCounting success', body.lt))
            .catch(() => logger.error('processAlarmCounting fail', err));
        }
      }

      const subParts = sub.split('/');
      const createdDt = new Date(subParts[subParts.length - 1]);
      AlarmService.create(device, createdDt, body.con)
        .catch((err) => logger.error('AlarmService.create fail', err));
    }
  }
  else if (sub == 'Info') {
    const updatedTargetData = { ...body.con };
    const srn = dataUtils.popKey(updatedTargetData, "serial_number");
    const city = dataUtils.popKey(updatedTargetData, "city");
    const address = dataUtils.popKey(updatedTargetData, "address");
    const lat = dataUtils.popKey(updatedTargetData, "latitude");
    const lng = dataUtils.popKey(updatedTargetData, "longitude");
    const install_dt = dataUtils.popKey(updatedTargetData, "installation_date");

    await DeviceService.update(
      srn,
      city,
      address,
      lat,
      lng,
      bluesen.dateStrToDateFormat(install_dt),
      updatedTargetData,
    );
  }
  else if (sub.startsWith('Info/')) {
    data = body.con;
  }
  else {
    data = bluesen.parseHexString('ADS', sub, body.con);
  }

  const roomIds = getDeviceRoomId({
    srn: device.srn,
    tdType: sub,
  });

  if (data) {
    const response = createDataResponse(sub, device.srn, data, body.lt, body.st);
    socketRoomEmit(roomIds, SEND_EVENT_NAME, [response])
      .then(() => {
        logger.debug(`NOIP - WS emit ${roomIds[0]} true`);
      })
      .catch(() => {
        logger.info(`NOIP - WS emit ${roomIds[0]} false`);
      });

    return response;
  }
  else
    logger.info(`NOIP - WS emitFail ${roomIds[0]} ${data}`);

  return null;
};

/**
 * 
 * @param {import("mysql2/promise").PoolConnection} conn 
 * @param {Object} device 
 * @param {string} sub 
 * @param {Object} body 
 * @param {string} [cntRn] 
 * @returns 
 */
const processUCXDataSend = async (device, sub, body, cntRn = undefined) => {
  let data = null;
  if (sub.startsWith('Alarm/Setting')) {
    data = body.con;
  }
  else if (sub.startsWith('Alarm/Monitor')) {
    data = body.con;
    if (sub.endsWith('/recog')) {
      const subParts = sub.split('/');
      const createdDt = new Date(subParts[subParts.length - 2]);
      AlarmService.recog(device.srn, createdDt, data)
        .catch((err) => logger.error('recog fail', err));
    }
    else {
      if (data.alarm_state) {
        if (data.extra_info &&
          data.extra_info.action && (
            data.extra_info.action.recog || data.extra_info.action.recognition_time
          )
        ) {
          data = undefined;
        }
        else {
          processFCMNotification(device, body, cntRn ?? body.rn)
            .catch(() => logger.error('processFCMNotification fail', err));
          processAlarmCounting(device, body, cntRn ?? body.rn, onem2m.parseDateTime(body.lt))
            .then(() => logger.info('processAlarmCounting success', body.lt))
            .catch(() => logger.error('processAlarmCounting fail', err));
        }
      }

      const subParts = sub.split('/');
      const createdDt = new Date(subParts[subParts.length - 1]);
      AlarmService.create(device, createdDt, body.con)
        .catch((err) => logger.error('AlarmService.create fail', err));
    }
  }
  else if (sub == 'Info') {
    const updatedTargetData = { ...body.con };
    const srn = dataUtils.popKey(updatedTargetData, "serial_number");
    const city = dataUtils.popKey(updatedTargetData, "city");
    const address = dataUtils.popKey(updatedTargetData, "address");
    const lat = dataUtils.popKey(updatedTargetData, "latitude");
    const lng = dataUtils.popKey(updatedTargetData, "longitude");
    const install_dt = dataUtils.popKey(updatedTargetData, "installation_date");

    await DeviceService.update(
      srn,
      city,
      address,
      lat,
      lng,
      bluesen.dateStrToDateFormat(install_dt),
      updatedTargetData,
    );
  }
  else if (sub.startsWith('Info/')) {
    data = body.con;
  }
  else {
    data = bluesen.parseHexString('UCX', sub, body.con);
  }

  const roomIds = getDeviceRoomId({
    srn: device.srn,
    tdType: sub,
  });

  if (data) {
    const response = createDataResponse(sub, device.srn, data, body.lt, body.st);
    socketRoomEmit(roomIds, SEND_EVENT_NAME, [response])
      .then(() => {
        logger.debug(`NOIP - WS emit ${roomIds[0]} true`);
      })
      .catch(() => {
        logger.info(`NOIP - WS emit ${roomIds[0]} false`);
      });

    return response;
  }
  else
    logger.info(`NOIP - WS emitFail ${roomIds[0]} ${data}`);

  return null;
};

/**
 * 
 * @param {import("mysql2/promise").PoolConnection} conn 
 * @param {Object} device 
 * @param {string} sub 
 * @param {Object} body 
 * @param {string} [cntRn] 
 * @returns 
 */
const processSWFDataSend = async (device, sub, body, cntRn = undefined) => {
  let data = null;
  if (sub.startsWith('Alarm/Setting')) {
    data = body.con;
  }
  else if (sub.startsWith('Alarm/Monitor')) {
    data = body.con;
    if (sub.endsWith('/recog')) {
      const subParts = sub.split('/');
      const createdDt = new Date(subParts[subParts.length - 2]);
      AlarmService.recog(device.srn, createdDt, data)
        .catch((err) => logger.error('recog fail', err));
    }
    else {
      if (data.alarm_state) {
        if (data.extra_info &&
          data.extra_info.action && (
            data.extra_info.action.recog || data.extra_info.action.recognition_time
          )
        ) {
          data = undefined;
        }
        else {
          processFCMNotification(device, body, cntRn ?? body.rn)
            .catch(() => logger.error('processFCMNotification fail', err));
          processAlarmCounting(device, body, cntRn ?? body.rn, onem2m.parseDateTime(body.lt))
            .then(() => logger.info('processAlarmCounting success', body.lt))
            .catch(() => logger.error('processAlarmCounting fail', err));
        }
      }

      const subParts = sub.split('/');
      const createdDt = new Date(subParts[subParts.length - 1]);
      AlarmService.create(device, createdDt, body.con)
        .catch((err) => logger.error('AlarmService.create fail', err));
    }
  }
  else if (sub == 'Info') {
    data = body.con;

    const updatedTargetData = { ...body.con };
    const srn = dataUtils.popKey(updatedTargetData, "serial_number");
    const city = dataUtils.popKey(updatedTargetData, "city");
    const address = dataUtils.popKey(updatedTargetData, "address");
    const lat = dataUtils.popKey(updatedTargetData, "latitude");
    const lng = dataUtils.popKey(updatedTargetData, "longitude");
    const install_dt = dataUtils.popKey(updatedTargetData, "installation_date");

    await DeviceService.update(
      srn,
      city,
      address,
      lat,
      lng,
      bluesen.dateStrToDateFormat(install_dt),
      updatedTargetData,
    );
  }
  else if (sub.startsWith('Info/')) {
    data = body.con;
  }
  else {
    data = typeof body.con === 'string' ? bluesen.parseHexString('SWF', sub, body.con) : body.con;
  }

  const roomIds = getDeviceRoomId({
    srn: device.srn,
    tdType: sub,
  });

  if (data) {
    const response = createDataResponse(sub, device.srn, data, body.lt, body.st);
    socketRoomEmit(roomIds, SEND_EVENT_NAME, [response])
      .then(() => {
        logger.debug(`NOIP - WS emit ${roomIds[0]} true`);
      })
      .catch(() => {
        logger.info(`NOIP - WS emit ${roomIds[0]} false`);
      });

    return response;
  }
  else
    logger.info(`NOIP - WS emitFail ${roomIds[0]} ${data}`);

  return null;
};


/**
   * 
   * @param {import("mysql2/promise").PoolConnection} conn 
   * @param {Object} device 
   * @param {string} sub 
   * @param {Object} body 
   * @param {string} cntRn 
   */
const processContentDataSend = async (device, sub, body, cntRn = undefined) => {
  if (duplicateCheckCache.has(body.ri)) {
    logger.debug('duplicate cin ri:', body.ri);
  }
  else {
    duplicateCheckCache.set(body.ri, true);
    if (device.type_name === 'ADS') {
      return await executeOnce(body.ri, () => processADSDataSend(device, sub, body, cntRn));
    }
    else if (device.type_name === 'UCX') {
      return await executeOnce(body.ri, () => processUCXDataSend(device, sub, body, cntRn));
    }
    else if (device.type_name === 'SWF') {
      return await executeOnce(body.ri, () => processSWFDataSend(device, sub, body, cntRn));
    }
    else if (device.type_name === '') {

    }
  }

  return null;
};