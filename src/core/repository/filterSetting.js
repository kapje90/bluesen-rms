const Joi = require('joi');

const BaseRepository = require('../model/base/repository');
const { RmsFilterSetting, RmsFilterSettingObject } = require('../model/schema/filterSetting');

/**
 * @extends {BaseRepository<import("../model/schema/filterSetting").RmsFilterSetting>}
 */
class RmsFilterSettingRepository extends BaseRepository {
  allowedSortColumns = ['ss_id', 'env', 'page', 'json'];

  constructor(conn) {
    super(conn, RmsFilterSetting);
    this.sortSchema = Joi.array().items(
      Joi.object({
        column: Joi.string().valid(...this.allowedSortColumns),
        direction: Joi.string().valid('asc', 'desc')
      })
    );
  }

  /**
   * @param {RmsFilterSettingObject} settingData 
   * @returns {Promise<boolean>}
   */
  async create(settingData) {
    const validatedData = RmsFilterSetting.validate(settingData);
    const query = `
    INSERT INTO rms_filter_setting 
    (ss_id, env, page, json) 
    VALUES (?, ?, ?, ?)
    ON DUPLICATE KEY UPDATE
    json = VALUES(json)
  `;
    const params = [
      validatedData.ss_id,
      validatedData.env,
      validatedData.page,
      validatedData.json
    ];

    return this.executeUpdate(query, params);
  }

  /**
   * @param {string} ss_id 
   * @param {('mobile'|'desktop')} env 
   * @param {string} page 
   * @returns {Promise<import("../model/schema/filterSetting").RmsFilterSetting|null>}
   */
  async findByPrimaryKey(ss_id, env, page) {
    this.validateUUID(ss_id);
    this.validateRequiredString(env, "env");
    this.validateRequiredString(page, "page");

    const query = `
      SELECT * FROM rms_filter_setting 
      WHERE ss_id = ? AND env = ? AND page = ?
      LIMIT 1
    `;
    return await this.findOne(query, [ss_id, env, page]);
  }

  /**
   * @param {string} ss_id 
   * @param {('mobile'|'desktop')} env 
   * @param {string} page 
   * @returns {Promise<any>}
   */
  async findJsonByPrimaryKey(ss_id, env, page) {
    this.validateUUID(ss_id);
    this.validateRequiredString(env, "env");
    this.validateRequiredString(page, "page");

    const query = `
      SELECT json FROM rms_filter_setting 
      WHERE ss_id = ? AND env = ? AND page = ?
      LIMIT 1
    `;
    const [rows] = await this._getConn().execute(query, [ss_id, env, page]);
    return JSON.parse(rows[0]?.json ?? '""');
  }

  /**
   * @param {string} ss_id 
   * @returns {Promise<import("../model/schema/filterSetting").RmsFilterSetting[]>}
   */
  async findBySessionId(ss_id) {
    this.validateUUID(ss_id);
    const query = 'SELECT * FROM rms_filter_setting WHERE ss_id = ?';
    const [rows] = await this._getConn().execute(query, [ss_id]);
    return rows.map(row => new RmsFilterSetting(row));
  }

  /**
   * @param {string} ss_id 
   * @param {('mobile'|'desktop')} env 
   * @param {string} page 
   * @param {RmsFilterSettingObject} settingData 
   * @returns {Promise<boolean>}
   */
  async update(ss_id, env, page, settingData) {
    const validatedData = RmsFilterSetting.validate({ ss_id, env, page, ...settingData });
    const query = `
      UPDATE rms_filter_setting 
      SET json = ?
      WHERE ss_id = ? AND env = ? AND page = ?
    `;
    const params = [
      validatedData.json,
      ss_id,
      env,
      page
    ];

    return this.executeUpdate(query, params);
  }

  /**
   * @param {string} ss_id 
   * @param {('mobile'|'desktop')} env 
   * @param {string} page 
   * @returns {Promise<boolean>}
   */
  async delete(ss_id, env, page) {
    this.validateUUID(ss_id);
    this.validateRequiredString(env, "env");
    this.validateRequiredString(page, "page");

    return this.executeUpdate(
      'DELETE FROM rms_filter_setting WHERE ss_id = ? AND env = ? AND page = ?',
      [ss_id, env, page]
    );
  }

  /**
   * @param {string} ss_id 
   * @returns {Promise<boolean>}
   */
  async deleteBySessionId(ss_id) {
    this.validateUUID(ss_id);
    return this.executeUpdate('DELETE FROM rms_filter_setting WHERE ss_id = ?', [ss_id]);
  }

  /**
   * @param {string} ss_id 
   * @param {Object} options
   * @param {number} [options.offset=0]
   * @param {number} [options.limit=10]
   * @param {Array<{column: string, direction: "asc"|"desc"}>} [options.sort=[]]
   * @returns {Promise<{settings: import("../model/schema/filterSetting").RmsFilterSetting[], total: number}>}
   */
  async findBySessionIdPaginated(ss_id, options = {}) {
    this.validateUUID(ss_id);
    const { offset = 0, limit = 10, sort = [] } = options;
    this.validateNonNegativeInteger(offset);
    this.validatePositiveInteger(limit);

    const orderByClause = this.buildOrderByClause(sort);

    const query = `SELECT * FROM rms_filter_setting WHERE ss_id = ? ${orderByClause} LIMIT ? OFFSET ?`;
    const countQuery = `SELECT COUNT(*) as total FROM rms_filter_setting WHERE ss_id = ?`;

    const [rows] = await this._getConn().execute(query, [ss_id, limit, offset]);
    const [countRows] = await this._getConn().execute(countQuery, [ss_id]);

    const settings = rows.map(row => new RmsFilterSetting(row));
    return { settings, total: countRows[0].total };
  }

  async executeUpdate(query, params) {
    const [result] = await this._getConn().execute(query, params);
    return result.affectedRows > 0;
  }

  buildOrderByClause(sort) {
    const { error, value } = this.sortSchema.validate(sort);
    if (error) {
      return '';
    }
    if (value.length > 0) {
      return 'ORDER BY ' + value.map(item =>
        `${item.column} ${item.direction.toUpperCase()}`
      ).join(', ');
    }
    return '';
  }
}

module.exports = RmsFilterSettingRepository;