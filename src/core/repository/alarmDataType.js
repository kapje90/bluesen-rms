const BaseRepository = require('../model/base/repository');
const { RmsAlarmDataType, RmsAlarmDataTypeObject } = require('../model/schema/alarmDataType');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmDataType").RmsAlarmDataType>}
 */
class RmsAlarmDataTypeRepository extends BaseRepository {
  /**
   * @type {Array<{idx: number, name:string, description:string}>}
   */
  static list = [];
  /**
   * @type {Object<string, number>}}
   */
  static nameToIdx = {};

  constructor(conn) {
    super(conn, RmsAlarmDataType);
  }

  static async init() {
    const { withTransaction } = require('../../../config/db');
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT idx, name, description FROM rms_alarm_data_type`
      );
      rows.forEach(value => {
        RmsAlarmDataTypeRepository.list.push(value);
        RmsAlarmDataTypeRepository.nameToIdx[value.name] = value.idx;
      });
    });
  }

  static getEventIdx() { return RmsAlarmDataTypeRepository.nameToIdx['event']; }
}

module.exports = RmsAlarmDataTypeRepository;