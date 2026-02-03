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
 * UCX 형식 데이터로부터 수질 음용 적합성 판정 계산
 * @param {Object} data - UCX 형식 데이터 또는 변환된 데이터
 * @returns {number} 1: 매우좋음, 2: 좋음, 3: 점검중
 */
function calculateWaterQuality(data) {
  // pH, 잔류염소, 탁도 값을 기반으로 판정
  // SWF 형식 필드명 또는 UCX 형식 필드명 모두 지원
  const ph = data.i5_ph_val ?? data.ph_val;
  const cl = data.i5_cl_val ?? data.cl_val;
  const tu = data.i5_tu_val ?? data.tu_val;
  
  // 기본값: 데이터가 없으면 점검중(3)
  if (ph === undefined || cl === undefined || tu === undefined) {
    return 3; // 점검중
  }
  
  // 판정 기준 (실제 기준에 맞게 조정 가능)
  // pH: 6.5~8.5, 잔류염소: 0.1~4.0, 탁도: 0~1.0
  const phOk = ph >= 6.5 && ph <= 8.5;
  const clOk = cl >= 0.1 && cl <= 4.0;
  const tuOk = tu >= 0 && tu <= 1.0;
  
  if (phOk && clOk && tuOk) {
    return 1; // 매우좋음
  } else if (phOk || clOk || tuOk) {
    return 2; // 좋음
  } else {
    return 3; // 점검중
  }
}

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
    // SWF AI 데이터 파싱 디버깅
    if (sub === 'AI') {
      logger.warn('[SWF AI 파싱 시작]', {
        srn: device.srn,
        sub,
        conType: typeof body.con,
        conLength: typeof body.con === 'string' ? body.con.length : 'N/A',
        conPreview: typeof body.con === 'string' ? body.con.substring(0, 100) : body.con
      });
    }
    
    if (typeof body.con === 'string') {
      // Hex 문자열인 경우: 실제 데이터 형식 감지
      const hexLength = body.con.length;
      
      // UCX 형식: 56자 (12개 필드 = 28 bytes = 56 hex characters)
      // SWF 형식: 86자 (18개 필드 = 43 bytes = 86 hex characters)
      const isUCXFormat = hexLength === 56 || (hexLength < 70 && hexLength > 50);
      
      if (isUCXFormat) {
        // UCX 형식으로 파싱 후 SWF 형식으로 변환
        logger.warn('[SWF AI] UCX 형식 데이터 감지, 변환 시작', {
          srn: device.srn,
          hexLength,
          expectedSWF: 86,
          expectedUCX: 56
        });
        
        const ucxData = bluesen.parseHexString('UCX', sub, body.con);
        
        if (ucxData) {
          // UCX 형식을 SWF 형식으로 변환
          data = {
            // UCX 필드 → SWF 필드 매핑
            i5_ph_val: ucxData.ph_val,
            i5_cl_val: ucxData.cl_val,
            i5_tu_val: ucxData.tu_val,
            i5_ec_val: ucxData.ec_val,
            i5_watertemp_val: ucxData.watertemp_val,
            
            // SWF 전용 필드: 계산하거나 기본값 설정
            driking_water_quality_result: calculateWaterQuality({
              i5_ph_val: ucxData.ph_val,
              i5_cl_val: ucxData.cl_val,
              i5_tu_val: ucxData.tu_val
            }),
            disinfection_ct: undefined, // UCX에 없음
            virus_inactivation_rate: undefined, // UCX에 없음
            food_poison_index: undefined, // UCX에 없음
            food_poison_level: undefined, // UCX에 없음
            daily_cold_water_amount: undefined, // UCX에 없음
            total_cold_water_amount: undefined, // UCX에 없음
            daily_hot_water_amount: undefined, // UCX에 없음
            total_hot_water_amount: undefined, // UCX에 없음
            daily_saved_carbon_amount: undefined, // UCX에 없음
            total_saved_carbon_amount: undefined, // UCX에 없음
            daily_user_count: undefined, // UCX에 없음
            total_user_count: undefined, // UCX에 없음
            
            // UCX 추가 필드 유지 (ph2_val, cl2_val 등)
            color_val: ucxData.color_val,
            ph2_val: ucxData.ph2_val,
            cl2_val: ucxData.cl2_val,
            tu2_val: ucxData.tu2_val,
            ec2_val: ucxData.ec2_val,
            watertemp2_val: ucxData.watertemp2_val,
            color2_val: ucxData.color2_val
          };
          
          logger.warn('[SWF AI] UCX → SWF 변환 완료', {
            srn: device.srn,
            ucxKeys: Object.keys(ucxData),
            swfKeys: Object.keys(data),
            driking_water_quality_result: data.driking_water_quality_result
          });
        } else {
          // UCX 파싱 실패 시 원본 SWF 파싱 시도
          logger.warn('[SWF AI] UCX 파싱 실패, SWF 파싱 시도', {
            srn: device.srn
          });
          data = bluesen.parseHexString('SWF', sub, body.con);
        }
      } else {
        // SWF 형식으로 파싱
        data = bluesen.parseHexString('SWF', sub, body.con);
      }
    } else if (typeof body.con === 'object' && body.con !== null) {
      // 이미 객체인 경우: UCX 형식 필드명을 SWF 형식으로 변환
      // 원본 객체를 복사하되, UCX 필드가 있으면 SWF 필드로 매핑
      const hasUCXFields = body.con.ph_val !== undefined || body.con.cl_val !== undefined || body.con.tu_val !== undefined;
      const hasSWFFields = body.con.i5_ph_val !== undefined || body.con.i5_cl_val !== undefined || body.con.i5_tu_val !== undefined;
      
      if (hasUCXFields && !hasSWFFields) {
        // UCX 형식 데이터를 SWF 형식으로 변환
        logger.warn('[SWF AI] 객체에서 UCX → SWF 변환 시작', {
          srn: device.srn,
          ucxKeys: Object.keys(body.con),
          hasUCXFields,
          hasSWFFields
        });
        
        // UCX 형식을 SWF 형식으로 완전히 변환 (원본 UCX 필드는 제거)
        data = {
          // UCX 필드 → SWF 필드 매핑
          i5_ph_val: body.con.ph_val,
          i5_cl_val: body.con.cl_val,
          i5_tu_val: body.con.tu_val,
          i5_ec_val: body.con.ec_val,
          i5_watertemp_val: body.con.watertemp_val,
          
          // SWF 전용 필드: 계산하거나 기본값 설정
          driking_water_quality_result: calculateWaterQuality({
            i5_ph_val: body.con.ph_val,
            i5_cl_val: body.con.cl_val,
            i5_tu_val: body.con.tu_val
          }),
          // SWF 전용 필드는 원본 데이터에 없으므로 undefined로 설정 (클라이언트에서 처리)
          disinfection_ct: body.con.disinfection_ct,
          virus_inactivation_rate: body.con.virus_inactivation_rate,
          food_poison_index: body.con.food_poison_index,
          food_poison_level: body.con.food_poison_level,
          daily_cold_water_amount: body.con.daily_cold_water_amount,
          total_cold_water_amount: body.con.total_cold_water_amount,
          daily_hot_water_amount: body.con.daily_hot_water_amount,
          total_hot_water_amount: body.con.total_hot_water_amount,
          daily_saved_carbon_amount: body.con.daily_saved_carbon_amount,
          total_saved_carbon_amount: body.con.total_saved_carbon_amount,
          daily_user_count: body.con.daily_user_count,
          total_user_count: body.con.total_user_count,
          
          // UCX 추가 필드 유지 (ph2_val, cl2_val 등)
          color_val: body.con.color_val,
          ph2_val: body.con.ph2_val,
          cl2_val: body.con.cl2_val,
          tu2_val: body.con.tu2_val,
          ec2_val: body.con.ec2_val,
          watertemp2_val: body.con.watertemp2_val,
          color2_val: body.con.color2_val
        };
        
        logger.warn('[SWF AI] 객체에서 UCX → SWF 변환 완료', {
          srn: device.srn,
          ucxKeys: Object.keys(body.con),
          swfKeys: Object.keys(data),
          driking_water_quality_result: data.driking_water_quality_result,
          hasVirusRate: data.virus_inactivation_rate !== undefined,
          hasFoodPoison: data.food_poison_index !== undefined,
          hasSavedCarbon: data.total_saved_carbon_amount !== undefined
        });
      } else {
        // 이미 SWF 형식이거나 혼합된 경우: 그대로 사용하되 필드 매핑만 수행
        data = { ...body.con };
        
        // UCX 형식 필드명을 SWF 형식으로 매핑 (SWF 필드가 없을 때만)
        if (data.ph_val !== undefined && data.i5_ph_val === undefined) {
          data.i5_ph_val = data.ph_val;
        }
        if (data.cl_val !== undefined && data.i5_cl_val === undefined) {
          data.i5_cl_val = data.cl_val;
        }
        if (data.tu_val !== undefined && data.i5_tu_val === undefined) {
          data.i5_tu_val = data.tu_val;
        }
        if (data.ec_val !== undefined && data.i5_ec_val === undefined) {
          data.i5_ec_val = data.ec_val;
        }
        if (data.watertemp_val !== undefined && data.i5_watertemp_val === undefined) {
          data.i5_watertemp_val = data.watertemp_val;
        }
        
        // SWF 전용 필드가 없으면 계산하거나 기본값 설정
        if (data.driking_water_quality_result === undefined) {
          data.driking_water_quality_result = calculateWaterQuality(data);
          logger.warn('[SWF AI] 객체에서 driking_water_quality_result 계산', {
            srn: device.srn,
            calculatedValue: data.driking_water_quality_result
          });
        }
      }
    } else {
      // 기타 경우: 그대로 사용
      data = body.con;
    }
    
    // SWF AI 데이터 파싱 결과 디버깅
    if (sub === 'AI') {
      logger.warn('[SWF AI 파싱 결과]', {
        srn: device.srn,
        sub,
        hasData: !!data,
        dataType: typeof data,
        dataKeys: data && typeof data === 'object' ? Object.keys(data) : [],
        dataPreview: data && typeof data === 'object' ? JSON.stringify(data).substring(0, 200) : data,
        // UCX 형식 필드 확인
        hasUCXFields: data && typeof data === 'object' ? {
          ph_val: data.ph_val !== undefined,
          cl_val: data.cl_val !== undefined,
          tu_val: data.tu_val !== undefined,
          ec_val: data.ec_val !== undefined,
          watertemp_val: data.watertemp_val !== undefined
        } : null,
        // SWF 형식 필드 확인
        hasSWFFields: data && typeof data === 'object' ? {
          i5_ph_val: data.i5_ph_val !== undefined,
          i5_cl_val: data.i5_cl_val !== undefined,
          i5_tu_val: data.i5_tu_val !== undefined,
          i5_ec_val: data.i5_ec_val !== undefined,
          i5_watertemp_val: data.i5_watertemp_val !== undefined,
          driking_water_quality_result: data.driking_water_quality_result !== undefined
        } : null
      });
    }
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
    
    // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 강제로 'SWF'로 처리
    let deviceType = device.type_name;
    if (device.srn && device.srn.startsWith('SWF-')) {
      deviceType = 'SWF';
      if (device.type_name !== 'SWF') {
        logger.warn(`[장치 타입 보정] SRN 기반으로 타입 변경: ${device.srn}, ${device.type_name} → SWF`);
      }
    }
    
    if (deviceType === 'ADS') {
      return await executeOnce(body.ri, () => processADSDataSend(device, sub, body, cntRn));
    }
    else if (deviceType === 'UCX') {
      return await executeOnce(body.ri, () => processUCXDataSend(device, sub, body, cntRn));
    }
    else if (deviceType === 'SWF') {
      return await executeOnce(body.ri, () => processSWFDataSend(device, sub, body, cntRn));
    }
    else if (deviceType === '') {

    }
  }

  return null;
};