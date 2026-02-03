const config = require('../../../config');
const logger = require('../../../logger');
const { getAlarmCountRoomId, SEND_ALARM_COUND_NAME } = require('../../messaging/socket/event/device');
const socketIo = require('../../messaging/mqtt/sub/socket.io');
const bluesen = require('../../utils/bluesen');
const onem2m = require('../../utils/onem2m');
const fcm = require('../../utils/fcm');

const DeviceService = require('./device');
const RmsDeviceRepository = require('../repository/device');
const RmsSessionRepository = require('../repository/session');
const RmsAlarmCountRepository = require('../repository/alarmCount');
const RmsAlarmItemsRepository = require('../repository/alarmItems');
const RmsAlarmItemTypeRepository = require('../repository/alarmItemType');
const RmsAlarmDataTypeRepository = require('../repository/alarmDataType');
const RmsAlarmTypeRepository = require('../repository/alarmType');
const RmsAlarmHistoryRepository = require('../repository/alarmHistory');
const RmsUserSettingRepository = require('../repository/userSetting');

class AlarmService {
  #conn;

  #alarmCountRep;
  #alarmHistoryRep;
  #userSettingRep;

  static SETTING_GROUP_NAME = `bluesen-rms-alarm-setting-group`;

  /**
   * 
   * @param {import("mysql2/promise").PoolConnection} [conn] 
   */
  constructor(conn) {
    this.#conn = conn;

    this.#alarmCountRep = new RmsAlarmCountRepository(this.#conn);
    this.#alarmHistoryRep = new RmsAlarmHistoryRepository(this.#conn);
    this.#userSettingRep = new RmsUserSettingRepository(this.#conn);
  }

  static async findSettings(deviceSrn) {
    const resoureName = `${deviceSrn}/Alarm/Setting`;
    const recive = await onem2m.core.get(resoureName, {
      fu: 1,
      ty: 3,
      lvl: 1,
    });

    if (recive.err) return [];

    const uril = recive["m2m:uril"];
    return Array.isArray(uril) ? uril : [];
  }

  /**
   * @param {number} userIdx 
   * @param {Array<string>} deviceSrns 
   * @param {{
   *  month: number|undefined,
   *  deviceType:string|undefined,
   *  alarmLevel:number|undefined,
   *  alarmType:number|undefined,
   *  alarmStatus:0|1|undefined,
   *  startMonth:Date|undefined,
   *  endMonth:Date|undefined,
   *  ignoreEvent:boolean|undefined,
   *  page:number|undefined,
   *  pageSize:number|undefined,
   * }} options 
   * @returns {Promise<{
   *  mode: string,
   *  month: number,
   *  start: Date,
   *  end: Date,
   *  page:number|undefined,
   *  pageSize:number|undefined,
   *  totalPages:number|undefined,
   *  data: Array<{fr: Array<string>, rn: string, cin:Object}>,
   *  alarmRecogs: Object<string, {fr: Array<string>, rn: string, cin:Object}>,
   *  alarmList: Array<{fr: Array<string>, rn: string, cin:Object}>
   * }>}
   */
  static async findMonitorsByOptions(userIdx, deviceSrns, options = {}) {
    let {
      month = config.const.DEFAULT_ALARM_HISTORY_PEROID,
      deviceType = undefined,
      alarmLevel = undefined,
      alarmType = undefined,
      alarmStatus = undefined,
      startMonth = undefined,
      endMonth = undefined,
      ignoreEvent = undefined,
      page = undefined,
      pageSize = undefined,
    } = options;

    const now = new Date();
    let start = new Date(new Date(now).setMonth(now.getMonth() - month));

    let end = now;
    if (startMonth) start = new Date(startMonth);
    if (endMonth) end = new Date(endMonth);
    let queryResult = await bluesen.alarmMonitor.getData(
      { start, end },
      {
        deviceSrns,
        format: "paths",
        query: { deviceType, alarmLevel, alarmType, alarmStatus, ignoreEvent }
      }
    ) || [];

    let totalPages = undefined;
    if (page || pageSize) {
      page = page > 0 ? Number(page) : 1;
      pageSize = pageSize > 0 ? Number(pageSize) : 10;
      totalPages = parseInt((queryResult.length - 1) / pageSize) + 1;
      queryResult = queryResult.slice((page - 1) * pageSize, page * pageSize);
    }

    const additionalQueryResult = [...queryResult, ...queryResult.map(value => `${value}/recog`)];
    const data = await onem2m.getDataByTempGroup(userIdx, additionalQueryResult);

    if (data.err) return data;

    const mode = (startMonth || endMonth) ? 'range' : 'month';
    const alarmList = [];
    const alarmRecogs = {};

    for (const item of data || []) {
      if (item.rn === 'recog') {
        alarmRecogs[item.fr[item.fr.length - 3]] = item;
      }
      else {
        alarmList.push(item);
      }
    }

    return { mode, month, start, end, page, pageSize, totalPages, data, alarmRecogs, alarmList };
  }

  /**
   * @param {Array<string>} deviceSrns 
   * @param {{
  *  date: number|undefined,
  *  month: number|undefined,
  *  deviceType:string|undefined,
  *  alarmLevel:number|undefined,
  *  alarmType:number|undefined,
  *  alarmStatus:Array<0|1|2>|0|1|2|undefined,
  *  startMonth:Date|undefined,
  *  endMonth:Date|undefined,
  *  ignoreEvent:boolean|undefined,
  *  installAddress:string|undefined,
  *  occString:string|undefined,
  *  page:number|undefined,
  *  pageSize:number|undefined,
  *  sort:Array<{column: string, direction: 'asc'|'desc'}>|undefined
  * }} options 
  * @returns {Promise<{
  *  mode: string,
  *  date: number,
  *  month: number,
  *  start: Date,
  *  end: Date,
  *  page:number|undefined,
  *  pageSize:number|undefined,
  *  total:number|undefined,
  *  totalPages:number|undefined,
  *  data: Array<{fr: Array<string>, rn: string, cin:Object}>,
  *  alarmRecogs: Object<string, {fr: Array<string>, rn: string, cin:Object}>,
  *  alarmList: Array<{fr: Array<string>, rn: string, cin:Object}>
  * }>}
  */
  async findMonitorsByOptions2(deviceSrns, options = {}) {
    let {
      date = config.const.DEFAULT_ALARM_HISTORY_PEROID,
      month = undefined,
      deviceType = undefined,
      alarmLevel = undefined,
      alarmType = undefined,
      alarmStatus = undefined,
      startMonth = undefined,
      endMonth = undefined,
      ignoreEvent = undefined,
      installAddress = undefined,
      occString = undefined,
      page = undefined,
      pageSize = undefined,
      sort = undefined,
    } = options;

    const now = new Date();
    let start = new Date(new Date(now).setDate(now.getDate() - date));
    let end = now;
    if (month) {
      start = new Date(new Date(now).setMonth(now.getMonth() - month));
      end = now;
    }
    start.setHours(0, 0, 0, 0);
    if (startMonth) start = new Date(startMonth);
    if (endMonth) end = new Date(endMonth);

    let totalPages = undefined;
    if (page || pageSize) {
      page = page > 0 ? Number(page) : 1;
      pageSize = pageSize > 0 ? Number(pageSize) : 10;
    }

    const alarmStatusValues = [].concat(alarmStatus); // 단일 값도 배열로 변환
    const alarm_state = alarmStatusValues.filter(a => a === 0 || a === 1);
    const hasRecog = alarmStatusValues.includes(2);
    const result = await this.#alarmHistoryRep.search({
      startCreatedTime: start,
      endCreatedTime: end,
      device_srn: deviceSrns,
      device_type: deviceType,
      alarm_level: alarmLevel,
      alarm_type: alarmType,
      alarm_state,
      hasRecog,
      address: installAddress,
      occ_string: occString,
      ignoreEvent: ignoreEvent,
      offset: page ? (page - 1) * pageSize : undefined,
      limit: pageSize ? pageSize : undefined,
      sort,
    });

    if (page || pageSize)
      totalPages = parseInt((result.totalPages - 1) / pageSize) + 1;

    const mode = (startMonth || endMonth) ? 'range' : month ? 'month' : 'date';

    return { mode, date, month, start, end, page, pageSize, total: result.totalPages, totalPages, data: result.data };
  }

  async findAlarms(uIdx, options = {}) {
    const now = new Date();
    const start = new Date(now);
    start.setDate(now.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
    start.setHours(0, 0, 0, 0);

    const alarmQuery = await this.#userSettingRep.findJsonByPrimaryKey(uIdx, 'alarm') || [];
    const { alarmLevels, alarmItems } = alarmQuery.reduce((acc, curr) => {
      const integerRegex = /^-?\d+$/;
      const isInt = integerRegex.test(curr);
      if (isInt)
        acc.alarmLevels.push(parseInt(curr, 10));
      else
        acc.alarmItems.push(curr.includes('.') ? curr.split('.').pop() : curr);

      return acc;
    }, { alarmLevels: [], alarmItems: [] });

    const alarmList = await this.#alarmHistoryRep.findAlarms({
      uIdx,
      levels: alarmLevels,
      items: alarmItems,
      startDate: start,
      page: options.page,
      pageSize: options.pageSize,
      sort: options.sort
    }
    );

    return { alarmQuery, alarmList, start, now };
  }

  /**
   * 
   * @param {number} uIdx 
   */
  async getAlarmCount(uIdx) {
    let alarmCount = 0;
    try {
      alarmCount = await this.#alarmCountRep.getCount(uIdx);
    } catch { }

    return alarmCount;
  }

  /**
   * 
   * @param {number} uIdx 
   */
  async resetAlarmCount(uIdx) {
    try {
      await this.#alarmCountRep.delete(uIdx, new Date());
    }
    catch { }

    const count = await this.getAlarmCount();

    const roomId = getAlarmCountRoomId(uIdx);
    DeviceService.io.to(roomId).emit(SEND_ALARM_COUND_NAME, count);
    socketIo.broadcastToRoom(roomId, SEND_ALARM_COUND_NAME, count);

    return count;
  }

  /**
   * @param {Object} info
   * @param {string} info.deviceType 
   * @param {string} info.deviceSrn 
   * @param {'LOGIN'|'LOGOUT'|'CONTROL'|'RECOGNITION'|'SETTING'} info.alarmItem 
   * @param {string} [info.extraInfo] 
   * @param {Date} [info.now] 
   */
  static async userAlarmGenerate(info) {
    try {
      let { deviceType, deviceSrn, alarmItem, extraInfo = "", now = new Date() } = info;
      alarmItem = alarmItem.toUpperCase();

      const idx = RmsAlarmDataTypeRepository.nameToIdx['event'] || 0;
      const isUserAlarm = RmsAlarmItemsRepository[deviceType].adtypeToName[idx]?.has(alarmItem) ?? false;

      if (isUserAlarm) {
        const alarmType = RmsAlarmTypeRepository.adtypeToName[idx].values().next().value;
        const alarmSettingRn = `${deviceSrn}/Alarm/Setting/${alarmItem}:${alarmType}/la`;

        let getRecive = await onem2m.core.get(alarmSettingRn);
        if (getRecive.err) {
          if (getRecive.err.status !== 404)
            logger.error('userAlarmGenerate1 fail', deviceSrn, getRecive);
          const ALARM_ITEM_STRING = {
            LOGIN: '로그인',
            LOGOUT: '로그아웃',
            CONTROL: '장치제어',
            RECOGNITION: '장치인식',
            SETTING: '장치설정',
          };
          getRecive = {
            "m2m:cin": {
              con: {
                alarm_item: alarmItem,
                alarm_enable: false,
                alarm_type: alarmType,
                alarm_level: 9,
                alarm_occ_string: `${ALARM_ITEM_STRING[alarmItem] ?? '이벤트'}`,
                alarm_delay: 0,
                alarm_free_string: `${ALARM_ITEM_STRING[alarmItem] ?? '이벤트'}`
              }
            }
          };
        }

        const getCin = getRecive["m2m:cin"];
        const getCon = getCin.con;
        // if (!getCon.alarm_enable) return; // 경보 사용 X

        const alarmLevel = Number(getCon.alarm_level) || 9;
        const alarmOccString = getCon.alarm_occ_string;

        const baseRn = `${deviceSrn}/Alarm/Monitor`;
        const rn = now.toISOString();
        const lbl = [`bluesen:Alarm:${deviceType}:${alarmItem}:${alarmType}:${alarmLevel}:1`];
        const con = {
          alarm_item: alarmItem,
          alarm_type: alarmType,
          alarm_level: alarmLevel,
          alarm_value: 0,
          alarm_state: getCon.alarm_enable ? 1 : 0,
          alarm_occ_time: bluesen.dateObjToDateTimeStr(now),
          alarm_occ_string: alarmOccString,
          alarm_free_string: alarmOccString,
          extra_info: extraInfo,
        };

        const createRecive = await onem2m.createContainerWithLblAndContentAndSub(
          baseRn,
          rn,
          lbl,
          bluesen.SUB_NAME,
          bluesen.createNotiUrl(),
          con
        );
        if (createRecive.err) {
          logger.error('userAlarmGenerate2 fail', deviceSrn, createRecive);
        }
      }
    }
    catch (err) {
      logger.error(err);
    }
  }

  static async init() {
    /**
     * 1. 장치 테이블에서 모든 장치 일련번호 가져오기
     * 2. 일련번호를 통해 Mobius에서 해당 AE 를 순회하며 Alarm/Monitor에서 fu=1을 통해 CNT 를 가져오는데 MS를 db에 마지막으로 기록된 일시를 기준으로 함.
     * 3. 가져온 CNT에 `/la`를 붙인 후 GROUP로 한번에 가져옴
     * 4. DB에 INSERT DUPLICATE UPDATE 수행
     */
    await config.db.withTransaction(async (conn) => {
      const deviceRep = new RmsDeviceRepository(conn);
      const srnInfos = await deviceRep.findAllDeviceSrn();
      const srnToType = {};
      const srnToCity = {};

      const alarmHistoryRep = new RmsAlarmHistoryRepository(conn);
      const lastDate = await alarmHistoryRep.getLastCreatedTime();

      const fu = 1;
      const ms = onem2m.stringfyDateTime(lastDate);

      const onem2mPromises = [];

      for (const srnInfo of srnInfos) {
        const resource = `${srnInfo.srn}/Alarm/Monitor`;

        const filterResult = await onem2m.core.get(resource, { ty: 3, fu, ms });
        const uril = filterResult?.['m2m:uril'] ?? [];

        onem2mPromises.push(onem2m.getDataByTempGroup(srnInfo.srn, uril));

        srnToType[srnInfo.srn] = srnInfo.type_name;
        srnToCity[srnInfo.srn] = srnInfo.city;
      }

      const result = await Promise.all(onem2mPromises);


      const alarmPromises = [];
      const listToBeRecog = [];
      const recogPromises = [];
      for (const part of result) {
        // 경보인식은 경보가 생성된 다음에 발생하고 part는 현재 생성시간기준 내림차순으로 되어 있어서
        // 역순 정렬을 하지 않으면 db에 삽입할 때 문제가 발생함.
        for (const alarm of part.reverse()) {
          if (alarm.fr.length < 6) continue;
          const srn = alarm.fr[1];
          const created_dt = new Date(alarm.fr[4]);
          const isRecog = alarm.fr[5] === 'recog';

          if (isRecog) {
            listToBeRecog.push({
              srn,
              created_dt,
              email: alarm.cin.con
            });
          }
          else {
            let occ_time = null;
            if (alarm.cin.con.alarm_occ_time) {
              occ_time = bluesen.dateTimeStrToDateObj(alarm.cin.con.alarm_occ_time);
            }
            let free_time = null;
            if (alarm.cin.con.alarm_free_time) {
              free_time = bluesen.dateTimeStrToDateObj(alarm.cin.con.alarm_free_time);
            }
            let duration_time = null;
            if (alarm.cin.con.alarm_duration_time) {
              duration_time = alarm.cin.con.alarm_duration_time;

              const hours = duration_time.slice(0, -4);
              const minutes = duration_time.slice(-4, -2);
              const seconds = duration_time.slice(-2);

              duration_time = `${hours}:${minutes}:${seconds}`;
            }

            let is_event = false;
            let is_alarm = true;
            if (RmsAlarmItemsRepository[srnToType[srn]].nameToData[alarm.cin.con.alarm_item]?.type === RmsAlarmItemTypeRepository.nameToIdx['Event']) {
              is_event = true;
              // 이벤트 타입이고 해제시간이 없지만 경보 상태가 0이면 경보발생 안함
              if (!free_time && alarm.cin.con.alarm_state === 0) is_alarm = false;
            }

            const data = {
              device_srn: srn,
              device_type: srnToType[srn],
              alarm_origin: is_event ? srnToCity[srn] : (RmsAlarmItemsRepository[srnToType[srn]].nameToData[alarm.cin.con.alarm_item]?.type_name ?? ''),
              alarm_item: alarm.cin.con.alarm_item,
              alarm_type: alarm.cin.con.alarm_type,
              alarm_level: alarm.cin.con.alarm_level,
              alarm_state: alarm.cin.con.alarm_state,
              alarm_value: alarm.cin.con.alarm_value,
              created_dt,
              occ_time,
              occ_string: alarm.cin.con.alarm_occ_string,
              free_time,
              free_string: alarm.cin.con.alarm_free_string,
              duration_time,
              is_alarm,
              extra_info: alarm.cin.con.extra_info
            };
            alarmPromises.push(alarmHistoryRep.creaetAlarm(data));
          }
        }
      }

      await Promise.all(alarmPromises);

      for (const recog of listToBeRecog) {
        recogPromises.push(alarmHistoryRep.processRecog(recog.srn, recog.created_dt, recog.email));
      }

      await Promise.all(recogPromises);
    });
  }

  static AlarmDataParse(device, created_dt, alarm) {
    let occ_time = null;
    if (alarm.alarm_occ_time) {
      occ_time = bluesen.dateTimeStrToDateObj(alarm.alarm_occ_time);
    }
    let free_time = null;
    if (alarm.alarm_free_time) {
      free_time = bluesen.dateTimeStrToDateObj(alarm.alarm_free_time);
    }
    let duration_time = null;
    if (alarm.alarm_duration_time) {
      duration_time = alarm.alarm_duration_time;

      const hours = duration_time.slice(0, -4);
      const minutes = duration_time.slice(-4, -2);
      const seconds = duration_time.slice(-2);

      duration_time = `${hours}:${minutes}:${seconds}`;
    }
    let is_event = false;
    let is_alarm = true;
    if (RmsAlarmItemsRepository[device.type_name].nameToData[alarm.alarm_item]?.type === RmsAlarmItemTypeRepository.nameToIdx['Event']) {
      is_event = true;
      // 이벤트 타입이고 해제시간이 없지만 경보 상태가 0이면 경보발생 안함
      if (!alarm.alarm_free_time && alarm.alarm_state === 0) is_alarm = false;
    }
    const data = {
      device_srn: device.srn,
      device_type: device.type_name,
      alarm_origin: is_event ? device.city : (RmsAlarmItemsRepository[device.type_name].nameToData[alarm.alarm_item]?.type_name ?? ''),
      alarm_item: alarm.alarm_item,
      alarm_type: alarm.alarm_type,
      alarm_level: alarm.alarm_level,
      alarm_state: alarm.alarm_state,
      alarm_value: alarm.alarm_value,
      created_dt,
      occ_time,
      occ_string: alarm.alarm_occ_string,
      free_time,
      free_string: alarm.alarm_free_string,
      duration_time,
      is_alarm,
      extra_info: alarm.extra_info
    };

    return data;
  }

  static create(device, created_dt, alarm) {
    const data = AlarmService.AlarmDataParse(device, created_dt, alarm);

    return config.db.withConnection(async (conn) => {
      const alarmHistoryRep = new RmsAlarmHistoryRepository(conn);

      return await alarmHistoryRep.creaetAlarm(data);
    });
  }

  static recog(srn, created_dt, email) {
    return config.db.withConnection(async (conn) => {
      const alarmHistoryRep = new RmsAlarmHistoryRepository(conn);
      return await alarmHistoryRep.processRecog(srn, created_dt, email);
    });
  }

  static setIntervalNotification() {
    return setInterval(
      async () => {
        try {
          const userData = await config.db.withConnection(async (conn) => {
            const alarmCountRep = new RmsAlarmCountRepository(conn);
            const sessionRep = new RmsSessionRepository(conn);

            const allCount = await alarmCountRep.getAllCount();

            return await Promise.all(
              allCount.map(async ({ idx, alarmCount }) => {
                const tokens = await sessionRep.findFCMTokensAsActivteSessionByUIdxAndDesktop(idx);
                return {
                  idx,
                  alarmCount,
                  tokens: tokens.map(t => t.fcm_token)
                };
              })
            );
          });

          const notificationResults = [];
          for (const { idx, alarmCount, tokens } of userData) {
            if (tokens.length === 0) continue;

            const sendResults = await fcm.sendFCMNotification(
              {
                title: `확인하지 않은 경보가 있습니다.`,
                body: `${alarmCount}개의 경보가 대기 중입니다.`,
                imageUrl: config.faviconUrl,
              },
              tokens
            );

            logger.debug(`interval ${idx}/${alarmCount} send:${sendResults.initialResults?.map(value => value.tokens.length).reduce((acc, curr) => acc + curr, 0) || 0} fail:${sendResults.finalFailedTokens?.length} deleted:${sendResults.tokensToDelete?.length}`);

            if (sendResults.tokensToDelete?.length) {
              notificationResults.push({
                idx,
                tokensToDelete: sendResults.tokensToDelete
              });
            }
          }

          const tokensToDelete = notificationResults.flatMap(r => r.tokensToDelete).filter(Boolean);
          if (tokensToDelete.length > 0) {
            await config.db.withConnection(async (conn) => {
              const sessionRep = new RmsSessionRepository(conn);
              await sessionRep.removeFCMTokens(tokensToDelete);
            });
          }
        } catch (error) {
          logger.error('Error in interval notification:', error);
        }
      },
      config.ALARM_CHECK_NOTIFICATION_INTERVAL_MS
    );
  }
}

module.exports = AlarmService;