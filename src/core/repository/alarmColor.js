const BaseRepository = require('../model/base/repository');
const { RmsAlarmColor, RmsAlarmColorObject } = require('../model/schema/alarmColor');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmColor").RmsAlarmColor>}
 */
class RmsAlarmColorRepository extends BaseRepository {
  /**
   * @type {Array<{
   *  color: string, 
   *  default: boolean, 
   * }>}
   */
  static list = [];

  constructor(conn) {
    super(conn, RmsAlarmColor);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT * FROM rms_alarm_color`
      );
      return rows
    });
    rows.forEach(value => {
      RmsAlarmColorRepository.list.push(value);
    });
  }
}

module.exports = RmsAlarmColorRepository;