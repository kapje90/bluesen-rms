const Joi = require('joi');

const BaseRepository = require('../model/base/repository');
const { RmsUserSetting, RmsUserSettingObject } = require('../model/schema/userSetting');

/** TODO: 이거수정
 * @extends {BaseRepository<import("../model/schema/userSetting").RmsUserSetting>}
 */
class RmsUserSettingRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsUserSetting);
  }

  /**
   * @param {RmsUserSettingObject} settingData 
   * @returns {Promise<boolean>}
   */
  async create(settingData) {
    const validatedData = RmsUserSetting.validate(settingData);
    const query = `
    INSERT INTO rms_user_setting 
    (u_idx, \`key\`, json) 
    VALUES (?, ?, ?)
    ON DUPLICATE KEY UPDATE
    json = VALUES(json)
  `;
    const params = [
      validatedData.u_idx,
      validatedData.key,
      validatedData.json
    ];

    return this.executeUpdate(query, params);
  }

  /**
   * @param {string} u_idx 
   * @param {string} key 
   * @returns {Promise<any>}
   */
  async findJsonByPrimaryKey(u_idx, key) {
    this.validatePositiveInteger(u_idx);
    this.validateRequiredString(key, "key");

    const query = `
      SELECT json FROM rms_user_setting 
      WHERE u_idx = ? AND \`key\` = ?
      LIMIT 1
    `;
    const [rows] = await this._getConn().execute(query, [u_idx, key]);
    return JSON.parse(rows[0]?.json ?? '""');
  }

  /**
   * @param {string} u_idx 
   * @returns {Promise<import("../model/schema/userSetting").RmsUserSetting[]>}
   */
  async findByUIdx(u_idx) {
    this.validatePositiveInteger(u_idx);
    const query = 'SELECT * FROM rms_user_setting WHERE u_idx = ?';
    const [rows] = await this._getConn().execute(query, [u_idx]);
    return rows.map(row => new RmsUserSetting(row));
  }

  /**
   * @param {string} u_idx 
   * @param {string} key 
   * @returns {Promise<boolean>}
   */
  async delete(u_idx, key) {
    this.validatePositiveInteger(u_idx);
    this.validateRequiredString(key, "page");

    return this.executeUpdate(
      'DELETE FROM rms_user_setting WHERE u_idx = ? AND \`key\` = ?',
      [u_idx, key]
    );
  }

  /**
   * @param {string} u_idx 
   * @returns {Promise<boolean>}
   */
  async deleteByUIdx(u_idx) {
    this.validatePositiveInteger(u_idx);
    return this.executeUpdate('DELETE FROM rms_user_setting WHERE u_idx = ?', [u_idx]);
  }
}

module.exports = RmsUserSettingRepository;