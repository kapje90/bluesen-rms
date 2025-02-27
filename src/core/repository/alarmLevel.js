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
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT al.*, ait.name AS type_name 
        FROM rms_alarm_level al 
        JOIN rms_alarm_item_type ait 
          ON al.ai_type = ait.idx`
      );
      return rows;
    });
    rows.forEach(value => {
      if (value.activation)
        RmsAlarmLevelRepository.list.push(value);
      RmsAlarmLevelRepository.levelToData[value.level] = {
        color: value.color,
        sound: value.sound ? value.sound : undefined,
      };
    });
  }

  static async reset() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT al.*, ait.name AS type_name 
        FROM rms_alarm_level al 
        JOIN rms_alarm_item_type ait 
          ON al.ai_type = ait.idx`
      );
      return rows;
    });
    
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
  }

  /**
   * 
   * @param {number} level 
   * @param {string} color 
   */
  updateColor(level, color) {
    Joi.assert(color, this.colorSchema, `"color" must be a hex string`);

    const query = `UPDATE rms_alarm_level SET color = ? WHERE level = ?`;
    const params = [color, level];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {number} level 
   * @param {string} sound 
   */
  updateSound(level, sound) {
    const query = `UPDATE rms_alarm_level SET sound = ? WHERE level = ?`;
    const params = [sound, level];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {Object<number, {sound?: string, color?: string}>} updates
   */
  async updateAlarmLevels(updates) {
    const queries = [];
    const validUpdates = Object.entries(updates).filter(([_, update]) => {
      return update.color != null || update.sound != null;
    });

    for (const [level, update] of validUpdates) {
      const setClauses = [];
      const params = [];

      if (update.color) {
        Joi.assert(update.color, this.colorSchema, `"color" must be a hex string`);
        setClauses.push('color = ?');
        params.push(update.color);
      }

      if (update.sound) {
        setClauses.push('sound = ?');
        params.push(update.sound);
      }

      if (setClauses.length > 0) {
        const query = `UPDATE rms_alarm_level SET ${setClauses.join(', ')} WHERE level = ?`;
        params.push(level);
        queries.push({ query, params });
      }
    }

    if (queries.length > 0) {
      for (const { query, params } of queries) {
        await this.executeUpdate(query, params);
      }

      RmsAlarmLevelRepository.reset();
    }
  }
}

module.exports = RmsAlarmLevelRepository;