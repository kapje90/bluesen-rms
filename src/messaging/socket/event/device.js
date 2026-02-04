const Joi = require('joi');

const logger = require('../../../../logger');
const lastReceivedStore = require('../../lastReceivedStore');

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

/** AI/DI 수신 시 통신 아이콘 2시간 녹색 유지용 저장 (페이지 재진입 시 복원) */
const updateLastReceivedIfData = (srn, tdType, dt) => {
  if (!srn || !dt) return;
  const isData = tdType === 'DI' || tdType === 'AI' || tdType.endsWith('/DI') || tdType.endsWith('/AI');
  if (isData && !String(tdType).startsWith('Info/Request')) lastReceivedStore.set(srn, dt);
};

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

      // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 강제 설정
      let actualTypeName = device.type_name;
      if (device.srn && device.srn.startsWith('SWF-')) {
        actualTypeName = 'SWF';
        device.type_name = 'SWF';
      }

      const dataTypeSet = DEVICE_DATA_TYPE[actualTypeName];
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
/**
 * UCX 형식 데이터로부터 수질 음용 적합성 판정 계산
 * @param {Object} data - UCX 형식 데이터 또는 변환된 데이터
 * @returns {number} 1: 매우좋음, 2: 좋음, 3: 점검중
 */
const calculateWaterQuality = (data) => {
  // pH, 잔류염소, 탁도 값을 기반으로 판정
  const ph = data.i5_ph_val ?? data.ph_val;
  const cl = data.i5_cl_val ?? data.cl_val;
  const tu = data.i5_tu_val ?? data.tu_val;

  // 기본값: 데이터가 없으면 점검중(3)
  if (ph === undefined || cl === undefined || tu === undefined) {
    return 3; // 점검중
  }

  // 판정 기준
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
};

/**
 * UCX 형식 데이터를 SWF 형식으로 변환
 * @param {Object} ucxData - UCX 형식 데이터
 * @returns {Object} SWF 형식 데이터
 */
const convertUCXToSWF = (ucxData) => {
  return {
    // UCX 필드 → SWF 필드 매핑
    i5_ph_val: ucxData.ph_val,
    i5_cl_val: ucxData.cl_val,
    i5_tu_val: ucxData.tu_val,
    i5_ec_val: ucxData.ec_val,
    i5_water_temp_val: ucxData.watertemp_val,

    // SWF 전용 필드: 계산하거나 기본값 설정
    driking_water_quality_result: calculateWaterQuality({
      i5_ph_val: ucxData.ph_val,
      i5_cl_val: ucxData.cl_val,
      i5_tu_val: ucxData.tu_val
    }),
    // SWF 전용 필드는 원본 데이터에 없으므로 undefined로 설정
    disinfection_ct: ucxData.disinfection_ct,
    virus_inactivation_rate: ucxData.virus_inactivation_rate,
    food_poison_index: ucxData.food_poison_index,
    food_poison_level: ucxData.food_poison_level,
    daily_cold_water_amount: ucxData.daily_cold_water_amount,
    total_cold_water_amount: ucxData.total_cold_water_amount,
    daily_hot_water_amount: ucxData.daily_hot_water_amount,
    total_hot_water_amount: ucxData.total_hot_water_amount,
    daily_saved_carbon_amount: ucxData.daily_saved_carbon_amount,
    total_saved_carbon_amount: ucxData.total_saved_carbon_amount,
    daily_user_count: ucxData.daily_user_count,
    total_user_count: ucxData.total_user_count,

    // UCX 추가 필드 유지 (ph2_val, cl2_val 등)
    color_val: ucxData.color_val,
    ph2_val: ucxData.ph2_val,
    cl2_val: ucxData.cl2_val,
    tu2_val: ucxData.tu2_val,
    ec2_val: ucxData.ec2_val,
    watertemp2_val: ucxData.watertemp2_val,
    color2_val: ucxData.color2_val
  };
};

const _dataSend = async (socket, cache, srn, tdType, typeName) => {
  // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 강제로 'SWF'로 처리
  let actualTypeName = typeName;
  if (srn && srn.startsWith('SWF-')) {
    actualTypeName = 'SWF';
  }

  // Info/Request 타입 디버깅
  if (tdType.startsWith('Info/Request')) {
    console.error('[Info/Request _dataSend] 함수 시작', JSON.stringify({
      srn,
      tdType,
      typeName,
      actualTypeName
    }));
    logger.error('[Info/Request _dataSend] 함수 시작', {
      srn,
      tdType,
      typeName,
      actualTypeName
    });
  }

  const cacheResp = await cache.get(srn, tdType);
  if (cacheResp) {
    // Info/Request 타입 캐시 확인
    if (tdType.startsWith('Info/Request')) {
      console.error('[Info/Request _dataSend] 캐시에서 데이터 발견', JSON.stringify({
        srn,
        tdType,
        hasCacheResp: !!cacheResp,
        cacheRespEvent: cacheResp?.event,
        cacheRespData: cacheResp?.data
      }));
      logger.error('[Info/Request _dataSend] 캐시에서 데이터 발견', {
        srn,
        tdType,
        hasCacheResp: !!cacheResp,
        cacheRespEvent: cacheResp?.event,
        cacheRespData: cacheResp?.data
      });
    }
    // 캐시에서 가져온 데이터도 변환 필요
    if (actualTypeName === 'SWF' && tdType === 'AI' && cacheResp.data) {
      const data = cacheResp.data;
      const hasUCXFields = data.ph_val !== undefined || data.cl_val !== undefined || data.tu_val !== undefined;
      const hasSWFFields = data.i5_ph_val !== undefined || data.i5_cl_val !== undefined || data.i5_tu_val !== undefined;

      if (hasUCXFields && !hasSWFFields) {
        // UCX 형식 데이터를 SWF 형식으로 변환
        logger.warn('[SWF AI 캐시 데이터 변환] UCX → SWF 변환', {
          srn,
          tdType,
          ucxKeys: Object.keys(data),
          beforeConversion: JSON.stringify(data).substring(0, 200)
        });

        const convertedData = convertUCXToSWF(data);
        const convertedResponse = {
          ...cacheResp,
          data: convertedData
        };

        logger.warn('[SWF AI 캐시 데이터 변환] 변환 완료', {
          srn,
          tdType,
          swfKeys: Object.keys(convertedData),
          afterConversion: JSON.stringify(convertedData).substring(0, 200)
        });

        updateLastReceivedIfData(srn, tdType, convertedResponse.dt);
        socket.emit(SEND_EVENT_NAME, convertedResponse);
        return;
      }
    }

    // Info/Request 타입 캐시 전송
    if (tdType.startsWith('Info/Request')) {
      console.error('[Info/Request _dataSend] 캐시에서 데이터 전송', JSON.stringify({
        srn,
        tdType,
        cacheRespEvent: cacheResp?.event,
        cacheRespData: cacheResp?.data
      }));
      logger.error('[Info/Request _dataSend] 캐시에서 데이터 전송', {
        srn,
        tdType,
        cacheRespEvent: cacheResp?.event,
        cacheRespData: cacheResp?.data
      });
    }

    updateLastReceivedIfData(srn, tdType, cacheResp.dt);
    socket.emit(SEND_EVENT_NAME, cacheResp);
  } else {
    // Info/Request 타입 캐시 미발견
    if (tdType.startsWith('Info/Request')) {
      console.error('[Info/Request _dataSend] 캐시에 데이터 없음, OneM2M 요청 시작', JSON.stringify({
        srn,
        tdType,
        actualTypeName
      }));
      logger.error('[Info/Request _dataSend] 캐시에 데이터 없음, OneM2M 요청 시작', {
        srn,
        tdType,
        actualTypeName
      });
    }

    const onem2mPath = `${srn}/${tdType}/la`;

    // Info/Request 타입일 때만 로그 출력
    if (tdType.startsWith('Info/Request')) {
      console.error('[Info/Request _dataSend] OneM2M 요청', JSON.stringify({
        srn,
        tdType,
        onem2mPath,
        actualTypeName
      }));
      logger.error('[Info/Request _dataSend] OneM2M 요청', {
        srn,
        tdType,
        onem2mPath,
        actualTypeName
      });
    }

    let onem2mResp;
    try {
      onem2mResp = await onem2m.get(onem2mPath);
    } catch (err) {
      console.error('[Info/Request _dataSend] OneM2M get 호출 에러', JSON.stringify({
        srn,
        tdType,
        onem2mPath,
        error: err.message,
        stack: err.stack
      }));
      logger.error('[Info/Request _dataSend] OneM2M get 호출 에러', {
        srn,
        tdType,
        onem2mPath,
        error: err.message,
        stack: err.stack
      });
      return;
    }

    // Info/Request 데이터 디버깅 - OneM2M 응답 확인
    if (tdType.startsWith('Info/Request') || tdType === 'Info') {
      const hasErr = !!onem2mResp?.err;
      const errType = typeof onem2mResp?.err;
      const errValue = onem2mResp?.err;

      console.error('[Info/Request _dataSend] OneM2M 응답 확인', JSON.stringify({
        srn,
        tdType,
        onem2mPath,
        hasErr,
        errType,
        errValue,
        errStatus: onem2mResp?.err?.status,
        errData: onem2mResp?.err?.data,
        onem2mRespKeys: onem2mResp ? Object.keys(onem2mResp) : [],
        onem2mRespType: typeof onem2mResp,
        fullResp: JSON.stringify(onem2mResp).substring(0, 500)
      }));
      logger.error('[Info/Request _dataSend] OneM2M 응답 확인', {
        srn,
        tdType,
        onem2mPath,
        hasErr,
        errType,
        errValue,
        errStatus: onem2mResp?.err?.status,
        errData: onem2mResp?.err?.data,
        onem2mRespKeys: onem2mResp ? Object.keys(onem2mResp) : [],
        onem2mRespType: typeof onem2mResp,
        fullResp: JSON.stringify(onem2mResp).substring(0, 500)
      });
    }

    // OneM2M 에러 처리
    if (onem2mResp?.err) {
      console.error('[Info/Request _dataSend] 에러 처리 블록 진입', {
        srn,
        tdType,
        hasErr: !!onem2mResp?.err,
        errType: typeof onem2mResp?.err
      });
      if (tdType.startsWith('Info/Request') || tdType === 'Info') {
        const errObj = onem2mResp.err;
        // 에러 상세 정보를 강제로 출력
        console.error('========================================');
        console.error('[Info/Request _dataSend] OneM2M 에러 응답');
        console.error('srn:', srn);
        console.error('tdType:', tdType);
        console.error('onem2mPath:', onem2mPath);
        console.error('errKeys:', Object.keys(errObj));
        console.error('errStatus:', errObj.status);
        console.error('errData:', errObj.data);
        console.error('errFull:', JSON.stringify(errObj, null, 2));
        console.error('fullResp:', JSON.stringify(onem2mResp, null, 2));
        console.error('========================================');

        logger.error('[Info/Request _dataSend] OneM2M 에러 응답', {
          srn,
          tdType,
          onem2mPath,
          errKeys: Object.keys(errObj),
          errStatus: errObj.status,
          errData: errObj.data,
          errFull: JSON.stringify(errObj),
          fullResp: JSON.stringify(onem2mResp)
        });

        // Info/Request/.../result 형식이고 404 에러인 경우, result 없이 시도
        const hasResult = tdType.includes('/result');
        const is404 = errObj.status === 404;
        console.error('[Info/Request _dataSend] 대체 경로 조건 체크', {
          tdType,
          hasResult,
          errStatus: errObj.status,
          is404,
          willTryFallback: hasResult && is404
        });
        logger.error('[Info/Request _dataSend] 대체 경로 조건 체크', {
          tdType,
          hasResult,
          errStatus: errObj.status,
          is404,
          willTryFallback: hasResult && is404
        });

        if (hasResult && is404) {
          const basePath = tdType.replace('/result', '');
          const fallbackPath = `${srn}/${basePath}/la`;
          console.error('[Info/Request _dataSend] result 컨테이너 없음, 대체 경로 시도', {
            originalPath: onem2mPath,
            basePath,
            fallbackPath: fallbackPath
          });
          logger.error('[Info/Request _dataSend] result 컨테이너 없음, 대체 경로 시도', {
            originalPath: onem2mPath,
            fallbackPath: fallbackPath
          });

          try {
            const fallbackResp = await onem2m.get(fallbackPath);
            if (!fallbackResp?.err && fallbackResp?.["m2m:cin"]) {
              console.error('[Info/Request _dataSend] 대체 경로 성공', {
                fallbackPath,
                hasCin: !!fallbackResp["m2m:cin"]
              });
              logger.error('[Info/Request _dataSend] 대체 경로 성공', {
                fallbackPath,
                hasCin: !!fallbackResp["m2m:cin"]
              });
              // 대체 경로에서 데이터를 가져왔으므로 계속 진행
              onem2mResp = fallbackResp;
            } else {
              console.error('[Info/Request _dataSend] 대체 경로도 실패', {
                fallbackPath,
                hasErr: !!fallbackResp?.err,
                errStatus: fallbackResp?.err?.status
              });
              logger.error('[Info/Request _dataSend] 대체 경로도 실패', {
                fallbackPath,
                hasErr: !!fallbackResp?.err,
                errStatus: fallbackResp?.err?.status
              });
              return;
            }
          } catch (fallbackErr) {
            console.error('[Info/Request _dataSend] 대체 경로 예외', {
              fallbackPath,
              error: fallbackErr.message
            });
            logger.error('[Info/Request _dataSend] 대체 경로 예외', {
              fallbackPath,
              error: fallbackErr.message
            });
            return;
          }
        } else {
          return;
        }
      } else {
        return;
      }
    }

    const cin = onem2mResp?.["m2m:cin"];
    const lt = cin?.lt;
    const st = cin?.st;
    const con = cin?.con;

    if (!(lt && con)) {
      if (tdType.startsWith('Info/Request') || tdType === 'Info') {
        logger.warn('[Info/Request _dataSend] OneM2M 데이터 없음', {
          srn,
          tdType,
          onem2mPath,
          hasLt: !!lt,
          hasCon: !!con,
          hasCin: !!cin,
          onem2mResp: onem2mResp ? JSON.stringify(onem2mResp).substring(0, 500) : null
        });
      }
      return;
    }

    let data = con;
    if (tdType.startsWith(`Alarm/Monitor`) && tdType.endsWith('/recog')) {
      //
    }
    else if (tdType === 'Info') {
      // Info 데이터는 일반적으로 JSON 객체이므로 파싱 불필요
      if (typeof con === 'string') {
        try {
          data = JSON.parse(con);
        } catch (e) {
          // JSON 파싱 실패 시 원본 반환
          data = con;
        }
      } else {
        data = con;
      }

      logger.debug('[Info _dataSend] Info 데이터 처리', {
        srn,
        tdType,
        conType: typeof con,
        dataType: typeof data,
        dataKeys: data && typeof data === 'object' ? Object.keys(data) : [],
        hasOperationTime: data && typeof data === 'object' ? {
          operation_start_time: data.operation_start_time !== undefined,
          operation_end_time: data.operation_end_time !== undefined
        } : null
      });

      // Backward compatibility for SWF Info fields: Map old keys to new keys if new keys are missing
      if (actualTypeName === 'SWF' && data && typeof data === 'object') {
        if (data.operation_wait_time === undefined && data.operation_standby_time !== undefined) {
          data.operation_wait_time = data.operation_standby_time;
        }
        if (data.data_transfer_time === undefined && data.data_transmission_cycle !== undefined) {
          data.data_transfer_time = data.data_transmission_cycle;
        }
      }
    }
    else if (tdType.startsWith('Info/Request') && tdType.endsWith('/result')) {
      // Info/Request/.../result 형식: 결과값 처리
      // 결과는 일반적으로 문자열 "success" 또는 "fail" 또는 JSON 객체
      if (typeof con === 'string') {
        try {
          data = JSON.parse(con);
        } catch (e) {
          // JSON 파싱 실패 시 문자열 그대로 사용 (예: "success", "fail")
          data = con;
        }
      } else {
        data = con;
      }

      console.error('[Info/Request _dataSend] 요청 결과 처리', JSON.stringify({
        srn,
        tdType,
        conType: typeof con,
        dataType: typeof data,
        dataValue: data,
        hasLt: !!lt,
        hasSt: !!st
      }));
      logger.error('[Info/Request _dataSend] 요청 결과 처리', {
        srn,
        tdType,
        conType: typeof con,
        dataType: typeof data,
        dataValue: data,
        hasLt: !!lt,
        hasSt: !!st
      });
    }
    else {
      data = typeof con === 'string' ? bluesen.parseHexString(actualTypeName, tdType, con) : con;

      // SWF 장치이고 객체로 파싱된 경우 UCX 형식 변환 확인
      if (actualTypeName === 'SWF' && tdType === 'AI' && typeof data === 'object' && data !== null) {
        const hasUCXFields = data.ph_val !== undefined || data.cl_val !== undefined || data.tu_val !== undefined;
        const hasSWFFields = data.i5_ph_val !== undefined || data.i5_cl_val !== undefined || data.i5_tu_val !== undefined;

        if (hasUCXFields && !hasSWFFields) {
          // UCX 형식 데이터를 SWF 형식으로 변환
          logger.warn('[SWF AI _dataSend] UCX → SWF 변환', {
            srn,
            tdType,
            ucxKeys: Object.keys(data),
            beforeConversion: JSON.stringify(data).substring(0, 200)
          });

          data = convertUCXToSWF(data);

          logger.warn('[SWF AI _dataSend] 변환 완료', {
            srn,
            tdType,
            swfKeys: Object.keys(data),
            afterConversion: JSON.stringify(data).substring(0, 200)
          });
        }
      }
    }
    const response = createDataResponse(tdType, srn, data, lt, st);
    cache.set(srn, tdType, response);

    // Info/Request/result 데이터 전송 디버깅
    if (tdType.startsWith('Info/Request') && tdType.endsWith('/result')) {
      // 장비 응답 타입 분석
      let responseType = 'unknown';
      let isActualResponse = false;

      if (typeof data === 'string') {
        if (data === 'success' || data === 'fail') {
          responseType = 'device_response_string';
          isActualResponse = true;
        } else {
          responseType = 'unknown_string';
        }
      } else if (typeof data === 'object' && data !== null) {
        const hasResult = data.result !== undefined || data.status !== undefined;
        const hasRequester = data.requester !== undefined;
        const hasRequestTime = data.request_time !== undefined;
        const hasRequestType = data.request_type !== undefined;
        const isRequestInfo = hasRequester && hasRequestTime && hasRequestType;
        const hasOnlyRequestFields = Object.keys(data).length === 3 && isRequestInfo;

        if (hasResult) {
          responseType = 'device_response_object';
          isActualResponse = true;
        } else if (hasOnlyRequestFields) {
          responseType = 'request_info_only';
          isActualResponse = false;
        } else {
          responseType = 'unknown_object';
        }
      }

      console.error('[Info/Request _dataSend] deviceData 이벤트 전송', JSON.stringify({
        srn,
        tdType,
        event: tdType,
        hasData: !!data,
        dataValue: data,
        responseType,
        isActualResponse,
        responseEvent: response.event,
        responseSrn: response.srn,
        responseData: response.data,
        timestamp: new Date().toISOString()
      }));
      logger.error('[Info/Request _dataSend] deviceData 이벤트 전송', {
        srn,
        tdType,
        event: tdType,
        hasData: !!data,
        dataValue: data,
        responseType,
        isActualResponse,
        responseEvent: response.event,
        responseSrn: response.srn,
        responseData: response.data,
        timestamp: new Date().toISOString()
      });

      // 요청 정보 객체만 받은 경우, 장비 응답을 기다리기 위해 주기적으로 재조회
      if (!isActualResponse && responseType === 'request_info_only') {
        console.error('[Info/Request _dataSend] 요청 정보 객체만 수신, 폴링 시작', {
          srn,
          tdType,
          requestTime: data.request_time
        });
        logger.error('[Info/Request _dataSend] 요청 정보 객체만 수신, 폴링 시작', {
          srn,
          tdType,
          requestTime: data.request_time
        });

        // 폴링 설정: 2초마다 최대 5회 (총 10초)
        const pollInterval = 2000; // 2초
        const maxPollCount = 5; // 최대 5회
        let pollCount = 0;
        const resultPath = onem2mPath; // 원래 경로 (result/la)
        // 대체 경로 계산 (초기 요청과 동일한 로직)
        const basePath = tdType.replace('/result', '');
        const fallbackPath = `${srn}/${basePath}/la`; // 대체 경로

        const pollTimer = setInterval(async () => {
          pollCount++;

          console.error('[Info/Request _dataSend] 폴링 실행', {
            srn,
            tdType,
            pollCount,
            maxPollCount,
            resultPath,
            fallbackPath
          });
          logger.error('[Info/Request _dataSend] 폴링 실행', {
            srn,
            tdType,
            pollCount,
            maxPollCount,
            resultPath,
            fallbackPath
          });

          try {
            // 1. result 경로 먼저 시도
            let pollResp = await onem2m.get(resultPath);
            let currentPollPath = resultPath;
            let usedPath = 'result';

            // 2. result 경로가 404면 대체 경로 시도
            if (pollResp?.err && pollResp?.err?.status === 404) {
              console.error('[Info/Request _dataSend] 폴링: result 경로 404, 대체 경로 시도', {
                srn,
                tdType,
                pollCount,
                resultPath,
                fallbackPath
              });
              logger.error('[Info/Request _dataSend] 폴링: result 경로 404, 대체 경로 시도', {
                srn,
                tdType,
                pollCount,
                resultPath,
                fallbackPath
              });

              pollResp = await onem2m.get(fallbackPath);
              currentPollPath = fallbackPath;
              usedPath = 'fallback';
            }

            console.error('[Info/Request _dataSend] 폴링 응답', {
              srn,
              tdType,
              pollCount,
              hasErr: !!pollResp?.err,
              errStatus: pollResp?.err?.status,
              hasCin: !!pollResp?.["m2m:cin"],
              usedPath,
              currentPollPath
            });
            logger.error('[Info/Request _dataSend] 폴링 응답', {
              srn,
              tdType,
              pollCount,
              hasErr: !!pollResp?.err,
              errStatus: pollResp?.err?.status,
              hasCin: !!pollResp?.["m2m:cin"],
              usedPath,
              currentPollPath
            });

            if (!pollResp?.err && pollResp?.["m2m:cin"]) {
              const pollCin = pollResp["m2m:cin"];
              const pollCon = pollCin?.con;
              let pollData = pollCon;

              // JSON 파싱 시도
              if (typeof pollCon === 'string') {
                try {
                  pollData = JSON.parse(pollCon);
                } catch (e) {
                  pollData = pollCon;
                }
              }

              console.error('[Info/Request _dataSend] 폴링 데이터 분석', {
                srn,
                tdType,
                pollCount,
                pollDataType: typeof pollData,
                pollDataValue: pollData,
                isString: typeof pollData === 'string',
                isObject: typeof pollData === 'object' && pollData !== null,
                hasResult: typeof pollData === 'object' && pollData !== null ? (pollData.result !== undefined || pollData.status !== undefined) : false
              });
              logger.error('[Info/Request _dataSend] 폴링 데이터 분석', {
                srn,
                tdType,
                pollCount,
                pollDataType: typeof pollData,
                pollDataValue: pollData,
                isString: typeof pollData === 'string',
                isObject: typeof pollData === 'object' && pollData !== null,
                hasResult: typeof pollData === 'object' && pollData !== null ? (pollData.result !== undefined || pollData.status !== undefined) : false
              });

              // 실제 장비 응답인지 확인
              const pollHasResult = typeof pollData === 'string' && (pollData === 'success' || pollData === 'fail') ||
                (typeof pollData === 'object' && pollData !== null && (pollData.result !== undefined || pollData.status !== undefined));

              if (pollHasResult) {
                // 실제 장비 응답 수신
                clearInterval(pollTimer);
                console.error('[Info/Request _dataSend] 폴링 중 장비 응답 수신', {
                  srn,
                  tdType,
                  pollCount,
                  pollData
                });
                logger.error('[Info/Request _dataSend] 폴링 중 장비 응답 수신', {
                  srn,
                  tdType,
                  pollCount,
                  pollData
                });

                // 장비 응답 전송
                const pollResponse = createDataResponse(tdType, srn, pollData, pollCin.lt, pollCin.st);
                cache.set(srn, tdType, pollResponse);
                socket.emit(SEND_EVENT_NAME, pollResponse);
                return;
              } else {
                console.error('[Info/Request _dataSend] 폴링 중 요청 정보 객체만 수신 (계속 대기)', {
                  srn,
                  tdType,
                  pollCount,
                  pollData
                });
                logger.error('[Info/Request _dataSend] 폴링 중 요청 정보 객체만 수신 (계속 대기)', {
                  srn,
                  tdType,
                  pollCount,
                  pollData
                });
              }
            } else {
              console.error('[Info/Request _dataSend] 폴링 중 OneM2M 에러 또는 데이터 없음', {
                srn,
                tdType,
                pollCount,
                hasErr: !!pollResp?.err,
                errStatus: pollResp?.err?.status,
                hasCin: !!pollResp?.["m2m:cin"]
              });
              logger.error('[Info/Request _dataSend] 폴링 중 OneM2M 에러 또는 데이터 없음', {
                srn,
                tdType,
                pollCount,
                hasErr: !!pollResp?.err,
                errStatus: pollResp?.err?.status,
                hasCin: !!pollResp?.["m2m:cin"]
              });
            }

            // 최대 재조회 횟수 도달 시 중단
            if (pollCount >= maxPollCount) {
              clearInterval(pollTimer);
              console.error('[Info/Request _dataSend] 폴링 종료 (최대 횟수 도달)', {
                srn,
                tdType,
                pollCount
              });
              logger.error('[Info/Request _dataSend] 폴링 종료 (최대 횟수 도달)', {
                srn,
                tdType,
                pollCount
              });
            }
          } catch (pollErr) {
            console.error('[Info/Request _dataSend] 폴링 중 에러', {
              srn,
              tdType,
              pollCount,
              error: pollErr.message,
              stack: pollErr.stack
            });
            logger.error('[Info/Request _dataSend] 폴링 중 에러', {
              srn,
              tdType,
              pollCount,
              error: pollErr.message,
              stack: pollErr.stack
            });

            // 최대 재조회 횟수 도달 시 중단
            if (pollCount >= maxPollCount) {
              clearInterval(pollTimer);
            }
          }
        }, pollInterval);
      }
    }

    // Info 데이터 전송 디버깅
    if (tdType === 'Info') {
      logger.warn('[Info _dataSend] 클라이언트로 전송', {
        srn,
        tdType,
        responseEvent: response.event,
        responseSrn: response.srn,
        responseDataKeys: response.data && typeof response.data === 'object' ? Object.keys(response.data) : [],
        hasOperationTime: response.data && typeof response.data === 'object' ? {
          operation_start_time: response.data.operation_start_time !== undefined,
          operation_end_time: response.data.operation_end_time !== undefined
        } : null,
        operation_start_time: response.data?.operation_start_time,
        operation_end_time: response.data?.operation_end_time
      });
    }

    updateLastReceivedIfData(srn, tdType, response.dt);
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
      // 강제 로그 출력 (console.log와 logger.error 모두 사용)
      console.error('[onDeviceData] requestData 이벤트 수신', JSON.stringify({
        srn: req.srn,
        tdType: req.tdType,
        detail: req.detail,
        userId: socket.user.id,
        reqKeys: Object.keys(req),
        reqString: JSON.stringify(req)
      }));
      logger.debug('[onDeviceData] requestData 이벤트 수신', {
        srn: req.srn,
        tdType: req.tdType,
        detail: req.detail,
        userId: socket.user.id,
      });

      const err = validateSubRequestType(req);
      if (err) {
        logger.warn('[onDeviceData] validation 실패', {
          srn: req.srn,
          tdType: req.tdType,
          detail: req.detail,
          error: err.message
        });
        return;
      }

      const device = await withConnection(async (conn) => {
        const deviceRep = new DeviceRepository(conn);
        const device = deviceRep.findWithTypeNameBySrnAndUIdx(req.srn, socket.user.id);
        return device;
      });
      if (!device) {
        logger.warn('[onDeviceData] 장치를 찾을 수 없음', {
          srn: req.srn,
          userId: socket.user.id
        });
        return;
      }

      // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 강제 설정
      let actualTypeName = device.type_name;
      if (device.srn && device.srn.startsWith('SWF-')) {
        actualTypeName = 'SWF';
        device.type_name = 'SWF';
      }

      const dataTypeSet = DEVICE_DATA_TYPE[actualTypeName];
      if (!dataTypeSet) {
        logger.warn('[onDeviceData] 장치 타입을 찾을 수 없음', {
          srn: req.srn,
          actualTypeName,
          availableTypes: Object.keys(DEVICE_DATA_TYPE)
        });
        return;
      }

      // Info/Request 타입도 허용하도록 수정
      const isInfoRequestType = typeof req.tdType === 'string' && req.tdType.startsWith('Info/Request');

      // Info/Request 타입 체크 디버깅
      if (isInfoRequestType) {
        console.error('[onDeviceData] Info/Request 타입 체크', JSON.stringify({
          srn: req.srn,
          tdType: req.tdType,
          hasInSet: dataTypeSet.has(req.tdType),
          dataTypeSetContents: Array.from(dataTypeSet),
          detail: req.detail
        }));
        logger.debug('[onDeviceData] Info/Request 타입 체크', {
          srn: req.srn,
          tdType: req.tdType,
          hasInSet: dataTypeSet.has(req.tdType),
          detail: req.detail
        });
      }

      if (
        (typeof req.tdType === 'string' && !dataTypeSet.has(req.tdType) && !isInfoRequestType) ||
        (Array.isArray(req.tdType) && !req.tdType.every(type => dataTypeSet.has(type) || type.startsWith('Info/Request')))
      ) {
        console.error('[onDeviceData] 유효하지 않은 tdType', JSON.stringify({
          srn: req.srn,
          tdType: req.tdType,
          actualTypeName,
          hasInSet: typeof req.tdType === 'string' ? dataTypeSet.has(req.tdType) : 'array',
          dataTypeSetContents: Array.from(dataTypeSet),
          isInfoRequestType
        }));
        logger.warn('[onDeviceData] 유효하지 않은 tdType', {
          srn: req.srn,
          tdType: req.tdType,
          actualTypeName,
        });
        return;
      }

      // 조건문 체크 디버깅
      const isString = typeof req.tdType === 'string';
      const hasInSet = isString ? dataTypeSet.has(req.tdType) : false;
      const conditionResult = isString && (hasInSet || isInfoRequestType);

      console.error('[onDeviceData] 조건문 체크', JSON.stringify({
        srn: req.srn,
        tdType: req.tdType,
        isString,
        hasInSet,
        isInfoRequestType,
        conditionResult,
        dataTypeSetContents: Array.from(dataTypeSet)
      }));
      logger.debug('[onDeviceData] 조건문 체크', {
        srn: req.srn,
        tdType: req.tdType,
        isString,
        hasInSet,
        isInfoRequestType,
        conditionResult,
      });

      if (typeof req.tdType === 'string' && (dataTypeSet.has(req.tdType) || isInfoRequestType)) {
        console.error('[onDeviceData] _dataSend 호출', JSON.stringify({
          srn: req.srn,
          tdType: req.tdType,
          detail: req.detail,
          fullTdType: req.detail ? `${req.tdType}/${req.detail}` : req.tdType,
          actualTypeName,
          isInfoRequestType
        }));
        logger.error('[onDeviceData] _dataSend 호출', {
          srn: req.srn,
          tdType: req.tdType,
          detail: req.detail,
          fullTdType: req.detail ? `${req.tdType}/${req.detail}` : req.tdType,
          actualTypeName,
          isInfoRequestType
        });

        try {
          // req.detail 체크 디버깅
          console.error('[onDeviceData] req.detail 체크 시작', JSON.stringify({
            srn: req.srn,
            step: 'before req.detail check'
          }));
          logger.error('[onDeviceData] req.detail 체크 시작', {
            srn: req.srn,
            step: 'before req.detail check'
          });

          console.error('[onDeviceData] req.detail 체크', JSON.stringify({
            srn: req.srn,
            hasDetail: !!req.detail,
            detailType: typeof req.detail,
            detailValue: req.detail,
            detailLength: req.detail ? req.detail.length : 0
          }));
          logger.error('[onDeviceData] req.detail 체크', {
            srn: req.srn,
            hasDetail: !!req.detail,
            detailType: typeof req.detail,
            detailValue: req.detail,
            detailLength: req.detail ? req.detail.length : 0
          });

          if (req.detail) {
            const fullTdType = `${req.tdType}/${req.detail}`;
            console.error('[onDeviceData] _dataSend 호출 직전 (detail 있음)', JSON.stringify({
              srn: req.srn,
              tdType: req.tdType,
              detail: req.detail,
              fullTdType,
              actualTypeName
            }));
            logger.error('[onDeviceData] _dataSend 호출 직전 (detail 있음)', {
              srn: req.srn,
              tdType: req.tdType,
              detail: req.detail,
              fullTdType,
              actualTypeName
            });
            try {
              await _dataSend(socket, cache, req.srn, fullTdType, actualTypeName);
              console.error('[onDeviceData] _dataSend 호출 완료 (detail 있음)', JSON.stringify({
                srn: req.srn,
                fullTdType
              }));
              logger.error('[onDeviceData] _dataSend 호출 완료 (detail 있음)', {
                srn: req.srn,
                fullTdType
              });
            } catch (err) {
              console.error('[onDeviceData] _dataSend 호출 에러 (detail 있음)', JSON.stringify({
                srn: req.srn,
                fullTdType,
                error: err.message,
                stack: err.stack
              }));
              logger.error('[onDeviceData] _dataSend 호출 에러 (detail 있음)', {
                srn: req.srn,
                fullTdType,
                error: err.message,
                stack: err.stack
              });
            }
          }
          else {
            console.error('[onDeviceData] _dataSend 호출 직전 (detail 없음)', JSON.stringify({
              srn: req.srn,
              tdType: req.tdType,
              actualTypeName
            }));
            logger.error('[onDeviceData] _dataSend 호출 직전 (detail 없음)', {
              srn: req.srn,
              tdType: req.tdType,
              actualTypeName
            });
            await _dataSend(socket, cache, req.srn, req.tdType, actualTypeName);
          }
        } catch (err) {
          console.error('[onDeviceData] req.detail 처리 에러', JSON.stringify({
            srn: req.srn,
            error: err.message,
            stack: err.stack
          }));
          logger.error('[onDeviceData] req.detail 처리 에러', {
            srn: req.srn,
            error: err.message,
            stack: err.stack
          });
          return;
        }
      }
      else if (Array.isArray(req.tdType) && req.tdType.every(type => dataTypeSet.has(type) || type.startsWith('Info/Request'))) {
        logger.debug('[onDeviceData] Array _dataSend 호출 시작', {
          srn: req.srn,
          tdTypes: req.tdType,
          count: req.tdType.length
        });
        // forEach는 비동기 함수를 기다리지 않으므로 Promise.all 사용
        await Promise.all(
          req.tdType.map(value => _dataSend(socket, cache, req.srn, value, actualTypeName))
        );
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