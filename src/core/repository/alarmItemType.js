const BaseRepository = require('../model/base/repository');
const { RmsAlarmItemType, RmsAlarmItemTypeObject } = require('../model/schema/alarmItemType');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmItemType").RmsAlarmItemType>}
 */
class RmsAlarmItemTypeRepository extends BaseRepository {
  /**
   * @type {Array<{idx: number, name:string, description:string}>}
   */
  static list = [];
  /**
   * @type {Object<string, number>}}
   */
  static nameToIdx = {};

  constructor(conn) {
    super(conn, RmsAlarmItemType);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT idx, name, description FROM rms_alarm_item_type`
      );
      return rows;
    });
    rows.forEach(value => {
      RmsAlarmItemTypeRepository.list.push(value);
      RmsAlarmItemTypeRepository.nameToIdx[value.name] = value.idx;
    });
  }
}

module.exports = RmsAlarmItemTypeRepository;