const BaseRepository = require('../model/base/repository');
const { RmsAlarmItems, RmsAlarmItemsObject } = require('../model/schema/alarmItems');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmItems").RmsAlarmItems>}
 */
class RmsAlarmItemsRepository extends BaseRepository {
  /**
   * @type {Array<{name: string, type:number, ad_type:number, description:string, type_name:string}>}
   */
  static list = [];
  /**
   * @type {Object<string, {name: string, type:number, ad_type:number, description:string, type_name:string}>}}
   */
  static nameToData = {};

  /**
   * @type {Object<number, Set<string>>}
   */
  static adtypeToName = {};

  constructor(conn) {
    super(conn, RmsAlarmItems);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT ai.*, ait.name AS type_name 
        FROM rms_alarm_items ai 
        JOIN rms_alarm_item_type ait 
          ON ai.type = ait.idx
        ORDER BY ai.description ASC`
      );
      return rows;
    });
    rows.forEach(value => {
      if (value.activation)
        RmsAlarmItemsRepository.list.push(value);
      RmsAlarmItemsRepository.nameToData[value.name] = value;

      if (!RmsAlarmItemsRepository.adtypeToName[value.ad_type])
        RmsAlarmItemsRepository.adtypeToName[value.ad_type] = new Set();
      RmsAlarmItemsRepository.adtypeToName[value.ad_type].add(value.name);
    });
  }
}

module.exports = RmsAlarmItemsRepository;