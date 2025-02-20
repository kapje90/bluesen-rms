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
    this.colorSchema = Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).required();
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
          sound: value.sound ? value.sound : undefined,
        };
      });
    });
  }

  static async reset() {
    const { withTransaction } = require('../../../config/db');
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT al.*, ait.name AS type_name 
        FROM rms_alarm_level al 
        JOIN rms_alarm_item_type ait 
          ON al.ai_type = ait.idx`
      );

      const newList = [];
      const newLevelToData = {};
      rows.forEach(value => {
        if (value.activation)
          newList.push(value);
        newLevelToData[value.level] = {
          color: value.color,
          sound: value.cound ? value.cound : undefined,
        };
      });

      RmsAlarmLevelRepository.list = newList;
      RmsAlarmLevelRepository.levelToData = newLevelToData;
    });
  }

  /**
   * 
   * @param {number} level 
   * @param {string} color 
   */
  updateColor(level, color) {
    Joi.assert(color, this.colorSchema, `"color" must be a hex string`);

    const query = `UPDATE rms_alarm_level SET color = ? WHERE level = ?`
    const params = [color, level];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {number} level 
   * @param {string} sound 
   */
  updateSound(level, sound) {
    const query = `UPDATE rms_alarm_level SET sound = ? WHERE level = ?`
    const params = [sound, level];

    return this.executeUpdate(query, params);
  }
}

module.exports = RmsAlarmLevelRepository;