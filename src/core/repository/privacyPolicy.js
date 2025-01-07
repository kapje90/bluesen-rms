const BaseRepository = require('../model/base/repository');
const { RmsPrivacyPolicy, RmsPrivacyPolicyObject } = require('../model/schema/privacyPolicy');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/privacyPolicy").RmsPrivacyPolicy>}
 */
class RmsPrivacyPolicyRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsPrivacyPolicy);
    this.versionSchema = Joi.string().pattern(/^\d{4}-\d{2}-\d{2}$/).required();
  }

  findLastVersion() {
    const query = `SELECT * FROM rms_privacy_policy ORDER BY version DESC LIMIT 1;`;
    return this.findOne(query);
  }

  findOneWithVersion(version) {
    Joi.assert(version, this.versionSchema, `"version" must be a date string`);
    const query = `SELECT * FROM rms_privacy_policy WHERE version = ?;`;
    return this.findOne(query, [version]);
  }

  /**
   * 
   * @returns {Promise<Array<string>>}
   */
  async findVersionList() {
    const sql = `
      SELECT version 
      FROM rms_privacy_policy 
      ORDER BY version DESC
    `;
    const [rows] = await this._getConn().execute(sql);
    return rows.map(row => row.version);
  }
}

module.exports = RmsPrivacyPolicyRepository;