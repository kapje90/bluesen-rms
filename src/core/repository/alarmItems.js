const BaseRepository = require('../model/base/repository');
const { RmsAlarmItems, RmsAlarmItemsObject } = require('../model/schema/alarmItems');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmItems").RmsAlarmItems>}
 */
class RmsAlarmItemsRepository extends BaseRepository {
  static ADS = {
    /**
     * @type {Array<{name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}
     */
    list: [],
    /**
     * @type {Object<string, {name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}}
     */
    nameToData: {},
    /**
     * @type {Object<number, Set<string>>}
     */
    adtypeToName: {},
  };

  static SWF = {
    /**
     * @type {Array<{name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}
     */
    list: [],
    /**
     * @type {Object<string, {name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}}
     */
    nameToData: {},
    /**
     * @type {Object<number, Set<string>>}
     */
    adtypeToName: {},
  };

  static UCX = {
    /**
     * @type {Array<{name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}
     */
    list: [],
    /**
     * @type {Object<string, {name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}}
     */
    nameToData: {},
    /**
     * @type {Object<number, Set<string>>}
     */
    adtypeToName: {},
  };

  static AQUA20005X = {
    /**
     * @type {Array<{name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}
     */
    list: [],
    /**
     * @type {Object<string, {name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}}
     */
    nameToData: {},
    /**
     * @type {Object<number, Set<string>>}
     */
    adtypeToName: {},
  };
  static AQUA20006P = {
    /**
     * @type {Array<{name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}
     */
    list: [],
    /**
     * @type {Object<string, {name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}}
     */
    nameToData: {},
    /**
     * @type {Object<number, Set<string>>}
     */
    adtypeToName: {},
  };

  static P2 = {
    /**
     * @type {Array<{name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}
     */
    list: [],
    /**
     * @type {Object<string, {name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}}
     */
    nameToData: {},
    /**
     * @type {Object<number, Set<string>>}
     */
    adtypeToName: {},
  };

  static P3 = {
    /**
     * @type {Array<{name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}
     */
    list: [],
    /**
     * @type {Object<string, {name: string, d_type:number, type:number, ad_type:number, description:string, type_name:string}>}}
     */
    nameToData: {},
    /**
     * @type {Object<number, Set<string>>}
     */
    adtypeToName: {},
  };

  constructor(conn) {
    super(conn, RmsAlarmItems);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT ai.*, dt.name AS device_type_name, ait.name AS type_name 
        FROM rms_alarm_items ai 
        JOIN rms_alarm_item_type ait 
          ON ai.type = ait.idx
        JOIN rms_device_type dt 
          ON ai.d_type = dt.idx
        ORDER BY ai.order ASC, ai.description ASC`
      );
      return rows;
    });
    rows.forEach(value => {
      const alarmItemAttr = RmsAlarmItemsRepository[value.device_type_name];
      if (alarmItemAttr) {
        if (value.activation) {
          alarmItemAttr.list.push(value);
        }
        alarmItemAttr.nameToData[value.name] = value;

        if (!alarmItemAttr.adtypeToName[value.ad_type])
          alarmItemAttr.adtypeToName[value.ad_type] = new Set();
        alarmItemAttr.adtypeToName[value.ad_type].add(value.name);
      }
    });
  }
}

module.exports = RmsAlarmItemsRepository;