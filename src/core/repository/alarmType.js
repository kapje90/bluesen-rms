const BaseRepository = require('../model/base/repository');
const { RmsAlarmType, RmsAlarmTypeObject } = require('../model/schema/alarmType');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmType").RmsAlarmType>}
 */
class RmsAlarmTypeRepository extends BaseRepository {
  /**
   * @type {Array<{
   *  name: number,
   *  ai_type: number,
   *  ad_type: number,
   *  description: string,
   *  type_name: string,
   * }>}
   */
  static list = [];

  /**
   * @type {Object<number, {
   *  name: number,
   *  ai_type: number,
   *  ad_type: number,
   *  description: string,
   *  type_name: string,
   * }>}
   */
  static nameToData = {};

  /**
   * @type {Set<number>}
   */
  static nameSet = new Set();

  static adtypeToName = {};

  constructor(conn) {
    super(conn, RmsAlarmType);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT at.*, ait.name AS type_name FROM rms_alarm_type at JOIN rms_alarm_item_type ait ON at.ai_type = ait.idx`
      );
      return rows;
    });
    rows.forEach(value => {
      RmsAlarmTypeRepository.list.push(value);
      RmsAlarmTypeRepository.nameSet.add(value.name);
      RmsAlarmTypeRepository.nameToData[value.name] = value;

      if (!RmsAlarmTypeRepository.adtypeToName[value.ad_type])
        RmsAlarmTypeRepository.adtypeToName[value.ad_type] = new Set();
      RmsAlarmTypeRepository.adtypeToName[value.ad_type].add(value.name);
    });
  }
}

module.exports = RmsAlarmTypeRepository;