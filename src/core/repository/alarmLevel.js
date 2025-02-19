const BaseRepository = require('../model/base/repository');
const { RmsAlarmLevel, RmsAlarmLevelObject } = require('../model/schema/alarmLevel');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmLevel").RmsAlarmLevel>}
 */
class RmsAlarmLevelRepository extends BaseRepository {
  static DEFAULT_COLOR = '#344a9a';
  /**
   * @type {Array<{level: number, ai_type: number, type_name: string, color:string, sound:string}>}
   */
  static list = [];
  /**
   * @type {Object<number, {color: string, sound: string|undefined}>}
   */
  static levelToData = {};

  constructor(conn) {
    super(conn, RmsAlarmLevel);
  }

  static async init() {
    const { withTransaction } = require('../../../config/db');
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT al.*, ait.name AS type_name 
        FROM rms_alarm_level al 
        JOIN rms_alarm_item_type ait 
          ON al.ai_type = ait.idx`
      );
      rows.forEach(value => {
        if (value.activation)
          RmsAlarmLevelRepository.list.push(value);
        RmsAlarmLevelRepository.levelToData[value.level] = {
          color: value.color,
          sound: value.cound ? value.cound : undefined, 
        };
      });
    });
  }
}

module.exports = RmsAlarmLevelRepository;