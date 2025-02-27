const Joi = require('joi');

const BaseRepository = require('../model/base/repository');
const { RmsUserDefaultSetting, RmsUserDefaultSettingObject } = require('../model/schema/userDefaultSetting');

/** TODO: 이거수정
 * @extends {BaseRepository<import("../model/schema/userDefaultSetting").RmsUserDefaultSetting>}
 */
class RmsUserDefaultSettingRepository extends BaseRepository {
  /**
   * @type {Object<string,string>}
   */
  static keyToJson = {};

  constructor(conn) {
    super(conn, RmsUserDefaultSetting);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const query = `SELECT * FROM rms_user_default_setting;`;
      const [rows] = await conn.execute(query);
      return rows;
    });
    for(const row of rows) {
      RmsUserDefaultSettingRepository.keyToJson[row.key] = row.json
    }
  }
}

module.exports = RmsUserDefaultSettingRepository;