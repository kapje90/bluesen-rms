const Joi = require('joi');

const logger = require('../../../../logger');

const bluesen = require('../../../utils/bluesen');
const onem2m = require('../../../utils/onem2m/core');
const { REQUIRED_SUBSCRIPTION_LIST: ADS_REQUIRED_SUBSCRIPTION_LIST } = require('../../../utils/bluesen/ads/define');
const { REQUIRED_SUBSCRIPTION_LIST: SWF_REQUIRED_SUBSCRIPTION_LIST } = require('../../../utils/bluesen/swf/define');
const { REQUIRED_SUBSCRIPTION_LIST: UCX_REQUIRED_SUBSCRIPTION_LIST } = require('../../../utils/bluesen/ucx/define');
const { REQUIRED_SUBSCRIPTION_LIST: AQUA5X_REQUIRED_SUBSCRIPTION_LIST } = require('../../../utils/bluesen/aqua2000-5x/define');
const { REQUIRED_SUBSCRIPTION_LIST: AQUA6P_REQUIRED_SUBSCRIPTION_LIST } = require('../../../utils/bluesen/aqua2000-6p/define');
const { REQUIRED_SUBSCRIPTION_LIST: P2_REQUIRED_SUBSCRIPTION_LIST } = require('../../../utils/bluesen/p2/define');
const { REQUIRED_SUBSCRIPTION_LIST: P3_REQUIRED_SUBSCRIPTION_LIST } = require('../../../utils/bluesen/p3/define');
const { withConnection } = require('../../../../config/db');
const DeviceRepository = require('../../../core/repository/device');
const AlarmCountRepository = require('../../../core/repository/alarmCount');
const AlarmItemsRepository = require('../../../core/repository/alarmItems');
const AlarmTypeRepository = require('../../../core/repository/alarmType');

const EVENT_SUB_DEVICE_NAME = "subToDevice";
const EVENT_UNSUB_DEVICE_NAME = "unsubToDevice";
const EVENT_DEVICE_DATA_NAME = "requestData";
const SEND_EVENT_NAME = 'deviceData';

const EVENT_ALARM_MONITORING_NAME = 'alarmMonitoring';
const SEND_ALARM_MONITORING_NAME = 'alarmMonitoring';

const EVENT_ALARN_COUNT_NAME = 'alarmCount';
const SEND_ALARM_COUND_NAME = 'alarmCount';


const ERROR_CODE = {
  INVALID_FORMAT: (msg) => {
    return {
      code: 'ERR_SOCKET_DEVICE_001',
      msg: msg
    };
  },
  FORBIDDEN_SRN: {
    code: 'ERR_SOCKET_DEVICE_002',
    msg: "forbidden device srn"
  },
  NOT_FOUND: {
    code: 'ERR_SOCKET_DEVICE_003',
    msg: "cannot find device type"
  },
  INVALID_TDTYPE: {
    code: 'ERR_SOCKET_DEVICE_004',
    msg: "invalid tdType(target data type)"
  },
};

const DEVICE_DATA_TYPE = {
  ADS: new Set(ADS_REQUIRED_SUBSCRIPTION_LIST),
  SWF: new Set(SWF_REQUIRED_SUBSCRIPTION_LIST),
  UCX: new Set(UCX_REQUIRED_SUBSCRIPTION_LIST),
  AQUA20005X: new Set(AQUA5X_REQUIRED_SUBSCRIPTION_LIST),
  AQUA20006P: new Set(AQUA6P_REQUIRED_SUBSCRIPTION_LIST),
  P2: new Set(P2_REQUIRED_SUBSCRIPTION_LIST),
  P3: new Set(P3_REQUIRED_SUBSCRIPTION_LIST),
};

/**
 * @typedef {Object} SubRequestType
 * @property {string} srn 장치 일련번호
 * @property {string|Array<string>} tdType 수신하고자 할 장치 데이터 타입
 */

/**
 * @typedef {Object} DataRequestType
 * @property {string} srn 장치 일련번호
 * @property {string} tdType 수신하고자 할 장치 데이터 타입
 * @property {string} detail 수신하고자 할 장치 데이터 타입 세부 타입
 */

const SubRequestTypeSchema = Joi.alternatives().try(
  Joi.object({
    srn: Joi.string().required().description('장치 일련번호'),
    tdType: Joi.alternatives().try(
      Joi.string(),
      Joi.array().items(Joi.string())
    ).required().description('수신하고자 할 장치 데이터 타입')
  }),

  Joi.object({
    srn: Joi.string().required().description('장치 일련번호'),
    tdType: Joi.string().required().description('수신하고자 할 장치 데이터 타입'),
    detail: Joi.string().required().description('수신하고자 할 장치 데이터 타입 세부 타입')
  })
);

/**
 * 
 * @param {SubRequestType|DataRequestType} sub 
 * @returns 
 */
const validateSubRequestType = (sub) => {
  const { error, _ } = SubRequestTypeSchema.validate(sub);
  return error;
};

/**
 * 
 * @param {SubRequestType|DataRequestType} sub 
 */
const getDeviceRoomId = (sub) => {
  if (Array.isArray(sub.tdType)) {
    return sub.tdType.map(tdType => `DEVICES/${sub.srn}/${tdType}`);
  }
  return [`DEVICES/${sub.srn}/${sub.tdType}${sub.detail ? '/' + sub.detail : ''}`];
};

/**
 * 
 * @param {number} userIdx 
 */
const getAlarmCountRoomId = (userIdx) => `USERS/${userIdx}/AlarmCount`;

/**
 * 
 * @param {number} userIdx 
 */
const getAlarmMonitoringRoomId = (userIdx) => `USERS/${userIdx}/AlarmMonitoring`;

/**
 * 
 * @param {string} event 
 * @param {string} srn 
 * @param {Object} data 
 * @param {Date} dt 
 * @returns 
 */
const createDataResponse = (event, srn, data, dt, st) => { return { event, srn, data, dt, st }; };

/**
 * 
 * @param {import("socket.io").Socket} socket 
 */
const onSubDevice = (socket) => {
  socket.on(
    EVENT_SUB_DEVICE_NAME,
    /**
     * @param {SubRequestType|DataRequestType} sub
     */
    async (sub) => {
      const baseResponse = {
        event: EVENT_SUB_DEVICE_NAME,
        request: sub,
      };

      const errEmit = (err) => {
        logger.info(`${socket.ip} ${socket.user.id || '-'} WS ERR ${EVENT_SUB_DEVICE_NAME} ${err.code} ${socket.user.founder}`);
        socket.emit("error", {
          ...baseResponse,
          err
        });
      };

      const err = validateSubRequestType(sub);
      if (err) {
        errEmit(ERROR_CODE.INVALID_FORMAT(err.message));
        return;
      }

      const device = await withConnection(async (conn) => {
        const deviceRep = new DeviceRepository(conn);
        const device = deviceRep.findWithTypeNameBySrnAndUIdx(sub.srn, socket.user.id);
        return device;
      });
      if (!device) {
        errEmit(ERROR_CODE.FORBIDDEN_SRN);
        return;
      }

      const dataTypeSet = DEVICE_DATA_TYPE[device.type_name];
      if (!dataTypeSet) {
        errEmit(ERROR_CODE.NOT_FOUND);
        return;
      }

      if (
        (typeof sub.tdType === 'string' && !dataTypeSet.has(sub.tdType)) ||
        (Array.isArray(sub.tdType) && !sub.tdType.every(type => dataTypeSet.has(type)))
      ) {
        errEmit(ERROR_CODE.INVALID_TDTYPE);
        return;
      }

      const roomIdList = getDeviceRoomId(sub);
      roomIdList.map(roomId => {
        socket.join(roomId);
        logger.debug(`${socket.ip} ${socket.user.id || '-'} WS ${EVENT_SUB_DEVICE_NAME} ${roomId} ${socket.user.founder}`);
      });
      socket.emit("success", baseResponse);
    }
  );
};

/**
 * 
 * @param {import("socket.io").Socket} socket 
 */
const onUnsubDevice = (socket) => {
  socket.on(
    EVENT_UNSUB_DEVICE_NAME,
    /**
     * @param {SubRequestType|DataRequestType} unsub
     */
    (unsub) => {
      const baseResponse = {
        event: EVENT_UNSUB_DEVICE_NAME,
        request: unsub,
      };

      const errEmit = (err) => {
        logger.info(`${socket.ip} ${socket.user.id || '-'} WS ERR ${EVENT_UNSUB_DEVICE_NAME} ${err.code} ${socket.user.founder}`);
        socket.emit("error", {
          ...baseResponse,
          err
        });
      };

      const err = validateSubRequestType(unsub);
      if (err) {
        errEmit(ERROR_CODE.INVALID_FORMAT(err.message));
        return;
      }

      const roomIdList = getDeviceRoomId(unsub);
      roomIdList.map(roomId => {
        socket.join(roomId);
        logger.debug(`${socket.ip} ${socket.user.id || '-'} WS ${EVENT_UNSUB_DEVICE_NAME} ${roomId} ${socket.user.founder}`);
      });

      socket.emit("success", baseResponse);
    }
  );
};

/**
 * 
 * @param {import("socket.io").Socket} socket 
 * @param {import("../../deviceCacheManager")} cache 
 * @param {string} srn 
 * @param {string} tdType 
 * @param {string} typeName 
 * @returns 
 */
const _dataSend = async (socket, cache, srn, tdType, typeName) => {
  const cacheResp = await cache.get(srn, tdType);
  if (cacheResp)
    socket.emit(SEND_EVENT_NAME, cacheResp);
  else {
    const onem2mResp = await onem2m.get(`${srn}/${tdType}/la`);
    const cin = onem2mResp?.["m2m:cin"];
    const lt = cin?.lt;
    const st = cin?.st;
    const con = cin?.con;
    if (!(lt && con)) return;

    let data = con;
    if (tdType.startsWith(`Alarm/Monitor`) && tdType.endsWith('/recog')) {
      //
    }
    else {
      data = typeof con === 'string' ? bluesen.parseHexString(typeName, tdType, con) : con;
    }
    const response = createDataResponse(tdType, srn, data, lt, st);
    cache.set(srn, tdType, response);

    socket.emit(SEND_EVENT_NAME, response);
  }
};

/**
 * 
 * @param {import("socket.io").Socket} socket 
 * @param {import("../../deviceCacheManager")} cache 
 */
const onDeviceData = (socket, cache) => {
  socket.on(
    EVENT_DEVICE_DATA_NAME,
    /**
     * 
     * @param {SubRequestType | DataRequestType} req 
     */
    async (req) => {
      const err = validateSubRequestType(req);
      if (err) return;

      const device = await withConnection(async (conn) => {
        const deviceRep = new DeviceRepository(conn);
        const device = deviceRep.findWithTypeNameBySrnAndUIdx(req.srn, socket.user.id);
        return device;
      });
      if (!device) return;

      const dataTypeSet = DEVICE_DATA_TYPE[device.type_name];
      if (!dataTypeSet) return;

      if (
        (typeof req.tdType === 'string' && !dataTypeSet.has(req.tdType)) ||
        (Array.isArray(req.tdType) && !req.tdType.every(type => dataTypeSet.has(type)))
      ) return;

      if (typeof req.tdType === 'string' && dataTypeSet.has(req.tdType)) {
        if (req.detail) {
          await _dataSend(socket, cache, req.srn, `${req.tdType}/${req.detail}`, device.type_name);
        }
        else {
          await _dataSend(socket, cache, req.srn, req.tdType, device.type_name);
        }
      }
      else if (Array.isArray(req.tdType) && req.tdType.every(type => dataTypeSet.has(type))) {
        req.tdType.forEach(async value => {
          await _dataSend(socket, cache, req.srn, value, device.type_name);
        });
      }
    }
  );
};

/**
 * 
 * @param {import("socket.io").Socket} socket 
 */
const onAlarmCount = (socket) => {
  socket.on(
    EVENT_ALARN_COUNT_NAME,
    /**
     * 
     * @param {boolean} sub `true`면 구독 및 데이터 요청, `false`면 구독 취소
     */
    async (sub) => {
      sub = sub ? true : false;
      const roomId = getAlarmCountRoomId(socket.user.id);
      if (sub) {
        socket.join(roomId);
        logger.debug(`${socket.ip} ${socket.user.id || '-'} WS ${EVENT_ALARN_COUNT_NAME}/${sub} ${roomId} ${socket.user.founder}`);

        const alarmCount = await withConnection(async (conn) => {
          const alarmCountRep = new AlarmCountRepository(conn);
          return await alarmCountRep.getCount(socket.user.id);
        });

        socket.emit(SEND_ALARM_COUND_NAME, alarmCount || 0);
      }
      else {
        socket.leave(roomId);
        logger.debug(`${socket.ip} ${socket.user.id || '-'} WS ${EVENT_SUB_DEVICE_NAME}/${sub} ${roomId} ${socket.user.founder}`);
      }
    }
  );
};

/**
 * 
 * @param {import("socket.io").Socket} socket 
 */
const onAlarmMonitoring = (socket) => {
  socket.on(
    EVENT_ALARM_MONITORING_NAME,
    /**
     * 
     * @param {type:'sub'|'unsub'|'newAlarm'} sub
     */
    async (sub) => {
      const roomId = getAlarmMonitoringRoomId(socket.user.id);
      if (sub === 'sub') {
        socket.join(roomId);
        socket.emit(SEND_ALARM_MONITORING_NAME, {
          type: 'sub',
          data: true
        });
        logger.debug(`${socket.ip} ${socket.user.id || '-'} WS ${SEND_ALARM_MONITORING_NAME}/${sub} ${roomId} ${socket.user.founder}`);
      }
      else if (sub === 'unsub') {
        socket.leave(roomId);
        socket.emit(SEND_ALARM_MONITORING_NAME, {
          type: 'unsub',
          data: true
        });
        logger.debug(`${socket.ip} ${socket.user.id || '-'} WS ${SEND_ALARM_MONITORING_NAME}/${sub} ${roomId} ${socket.user.founder}`);
      }
      else if (sub === 'newAlarm') {
        const date = new Date(sub.date);
        if (!isNaN(date)) {
          const srnToTypeObj = await withConnection(async (conn) => {
            const DeviceService = require('../../../core/service/device'); // 순환참조 방지
            const deviceService = new DeviceService(conn);
            const { srnToTypeObj } = await deviceService.getDeviceListWithUtils(socket.user.id);
            return srnToTypeObj;
          });

          const AlarmService = require('../../../core/service/alarm'); // 순환참조 방지
          const alarmHistory = await AlarmService.findMonitorsByOptions(
            socket.user.id,
            Object.keys(srnToTypeObj),
            {
              startMonth: date,
            }
          );

          if (alarmHistory.alarmList.length) {
            const newData = [];
            for (const alarm of alarmHistory.alarmList) {
              const key = alarm.rn;
              const deviceType = srnToTypeObj[alarm.fr[1]].type;
              const deviceTypeDescription = srnToTypeObj[alarm.fr[1]].typeDescription;
              const srn = srnToTypeObj[alarm.fr[1]].srn;
              const city = srnToTypeObj[alarm.fr[1]].city;
              const address = srnToTypeObj[alarm.fr[1]].address;
              const alarm_item = alarm.cin.con.alarm_item;
              const alarm_type = alarm.cin.con.alarm_type;
              const alarm_type_description =
                AlarmTypeRepository.nameToData[alarm.cin.con.alarm_type]?.description ?? '';
              const alarm_origin = is_event ?
                srnToTypeObj[alarm.fr[1]].city :
                (AlarmItemsRepository[deviceType].nameToData[alarm.cin.con.alarm_item]?.type_name ?? '');
              const alarm_level = alarm.cin.con.alarm_level;
              const alarm_value = alarm.cin.con.alarm_value;
              const alarm_state = alarm.cin.con.alarm_state;
              const alarm_occ_string = alarm.cin.con.alarm_occ_string;
              const alarm_occ_time = alarm.cin.con.alarm_occ_time;
              const alarm_free_string = alarm.cin.con.alarm_free_string;
              const alarm_free_time = alarm.cin.con.alarm_free_time;
              const alarm_recog = alarmHistory.alarmRecogs[alarm.rn] ? true : false;
              newData.push({
                key, deviceType, deviceTypeDescription, srn, city, address, alarm_item,
                alarm_type, alarm_type_description, alarm_origin, alarm_level, alarm_value, alarm_state,
                alarm_occ_string, alarm_occ_time, alarm_free_string, alarm_free_time, alarm_recog
              });
            }

            socket.emit(
              SEND_ALARM_MONITORING_NAME,
              {
                type: 'newAlarm',
                data: newData
              }
            );
          }
          logger.debug(`${socket.ip} ${socket.user.id || '-'} WS ${SEND_ALARM_MONITORING_NAME}/${sub} ${roomId} ${socket.user.founder}`, newData);
        }
      }
    }
  );
};

/**
 * 
 * @param {import("socket.io").Socket} socket 
 * @param {import("../../deviceCacheManager")} cache 
 */
const onDevice = (socket, cache) => {
  onSubDevice(socket);
  onUnsubDevice(socket);
  onDeviceData(socket, cache);
  onAlarmCount(socket);
  onAlarmMonitoring(socket);
};

module.exports = {
  onDevice,
  EVENT_SUB_DEVICE_NAME,
  EVENT_UNSUB_DEVICE_NAME,
  SEND_EVENT_NAME,
  DEVICE_DATA_TYPE,
  EVENT_ALARN_COUNT_NAME,
  SEND_ALARM_COUND_NAME,
  EVENT_ALARM_MONITORING_NAME,
  SEND_ALARM_MONITORING_NAME,
  getDeviceRoomId,
  getAlarmCountRoomId,
  getAlarmMonitoringRoomId,
  createDataResponse,
};