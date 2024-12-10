const config = require('../../../config');
const { getAlarmCountRoomId, SEND_ALARM_COUND_NAME } = require('../../messaging/socket/event/device');
const bluesen = require('../../utils/bluesen');
const onem2m = require('../../utils/onem2m');

const DeviceService = require('./device');
const RmsDeviceRepository = require('../repository/device');
const RmsAlarmCountRepository = require('../repository/alarmCount');
const RmsAlarmItemsRepository = require('../repository/alarmItems');
const RmsAlarmDataTypeRepository = require('../repository/alarmDataType');
const RmsAlarmTypeRepository = require('../repository/alarmType');

class AlarmService {
  #conn;

  #alarmCountRep;

  static SETTING_GROUP_NAME = `bluesen-rms-alarm-setting-group`;

  /**
   * 
   * @param {import("mysql2/promise").PoolConnection} [conn] 
   */
  constructor(conn) {
    this.#conn = conn;

    this.#alarmCountRep = new RmsAlarmCountRepository(this.#conn);
  }

  static async findSettings(deviceSrn) {
    const resoureName = `${deviceSrn}/Alarm/Setting`;
    const recive = await onem2m.core.get(resoureName, {
      fu: 1,
      ty: 3,
      lvl: 1,
    });

    if (recive.err) return [];

    return recive["m2m:uril"];
  }

  static async findMonitorsMidByDeviceSrn(deviceSrn) {
    const start = `2000-01-01T00:00:00Z`;
    const end = new Date();
    return await bluesen.alarmMonitor.getData(
      { start, end },
      {
        deviceSrns: [deviceSrn],
        format: "paths"
      }
    ) || [];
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

    return count;
  }

  /**
   * @param {Object} info
   * @param {string} info.deviceType 
   * @param {string} info.deviceSrn 
   * @param {'LOGIN'|'LOGOUT'|'CONTROL'|'RECOGNITION'|'SETTING'} info.alarmItem 
   * @param {string} [info.additionalMessage] 
   * @param {Date} [info.now] 
   */
  static async userAlarmGenerate(info) {
    try {
      let { deviceType, deviceSrn, alarmItem, additionalMessage = undefined, now = new Date() } = info;
      alarmItem = alarmItem.toUpperCase();

      const idx = RmsAlarmDataTypeRepository.nameToIdx['event'] || 0;
      const isUserAlarm = RmsAlarmItemsRepository.adtypeToName[idx]?.has(alarmItem) ?? false;
      if (isUserAlarm) {
        const alarmType = RmsAlarmTypeRepository.adtypeToName[idx].values().next().value;
        const alarmSettingRn = `${deviceSrn}/Alarm/Setting/${alarmItem}:${alarmType}/la`;

        const getRecive = await onem2m.core.get(alarmSettingRn);
        if (getRecive.err) {
          if (getRecive.err.status !== 404)
            console.error('userAlarmGenerate1 fail', deviceSrn, getRecive);
          return;
        }

        const getCin = getRecive["m2m:cin"];
        const getCon = getCin.con;

        if (!getCon.alarm_enable) return; // 경보 사용 X

        const alarmLevel = Number(getCon.alarm_level) || 0;
        const userAlarmOccString = getCon.alarm_occ_string ? `[${getCon.alarm_occ_string}] ` : '';
        const alarmOccString = additionalMessage ? `${userAlarmOccString}${additionalMessage}` : getCon.alarm_occ_string;

        const baseRn = `${deviceSrn}/Alarm/Monitor`;
        const rn = now.toISOString();
        const lbl = [`bluesen:Alarm:${deviceType}:${alarmItem}:${alarmType}:${alarmLevel}:1`];
        const con = {
          alarm_item: alarmItem,
          alarm_type: alarmType,
          alarm_level: alarmLevel,
          alarm_value: 0,
          alarm_state: 1,
          alarm_occ_time: bluesen.dateObjToDateTimeStr(now),
          alarm_occ_string: alarmOccString,
        };
        const createRecive = await onem2m.createContainerWithLblAndContent(baseRn, rn, lbl, con);
        if (createRecive.err) {
          console.error('userAlarmGenerate2 fail', deviceSrn, createRecive);
        }
      }
    }
    catch (err) {
      console.error(err);
    }
  }

  /**
   * 
   * @param {Object} info 
   * @param {number} info.uIdx
   * @param {'LOGIN'|'LOGOUT'|'CONTROL'|'RECOGNITION'|'SETTING'} info.alarmItem 
   * @param {string} [info.additionalMessage] 
   */
  static async userAlarmGenerateByUIdx(info) {
    config.db.withTransaction(async (conn) => {
      try {
        const now = new Date();
        const devices = await new RmsDeviceRepository(conn).findListWithTypeNameByUIdx(info.uIdx);
        devices.forEach(async device => {
          await AlarmService.userAlarmGenerate({
            deviceType: device.type_name,
            deviceSrn: device.srn,
            alarmItem: info.alarmItem,
            additionalMessage: info.additionalMessage,
            now,
          });
        });
      }
      catch (err) {
        console.err(err);
      }
    });
  }
}

module.exports = AlarmService;