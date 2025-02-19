const BaseRepository = require('../model/base/repository');
const { RmsAlarmSound, RmsAlarmSoundObject } = require('../model/schema/alarmSound');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmSound").RmsAlarmSound>}
 */
class RmsAlarmSoundRepository extends BaseRepository {
  static DEFAULT_COLOR = '#344a9a';
  /**
   * @type {Array<{
   *  url: string, 
   *  name: string, 
   *  description: string, l
   *  licenseJSON:{
   *    author: string,
   *    copyright_year: number,
   *    license_type: string,
   *    source: string,
   *    source_url: string,
   *    attribution_html: string,
   *  }
   * }>}
   */
  static list = [];

  constructor(conn) {
    super(conn, RmsAlarmSound);
  }

  static async init() {
    const { withTransaction } = require('../../../config/db');
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT * FROM rms_alarm_sound`
      );
      rows.forEach(value => {
        value.licenseJSON = JSON.parse(value.licenseJSON);
        RmsAlarmSoundRepository.list.push(value);
      });
    });
  }
}

module.exports = RmsAlarmSoundRepository;