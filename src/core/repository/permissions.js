const BaseRepository = require('../model/base/repository');
const { RmsPermissions, RmsPermissionsObject } = require('../model/schema/permissions');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/permissions").RmsPermission>}
 */
class RmsPermissionsRepository extends BaseRepository {
  /**
   * @type {Object<string, number>}
   */
  static nameToIdx = {};
  /**
   * @type {Array<{idx: number, name: string, description: string}>}
   */
  static list = [];
  constructor(conn) {
    super(conn, RmsPermissions);
    this.nameSchema = Joi.string().min(1).max(50);
  }

  findByName(name) {
    const { error, value } = this.nameSchema.validate(name);
    if (error) throw new TypeError('Invalid "name" format.');

    return this.findOne('SELECT * FROM rms_permissions WHERE name = ?', [value]);
  }

  findByIdx(idx) {
    this.validatePositiveInteger(idx, "idx");

    return this.findOne('SELECT * FROM rms_permissions WHERE idx = ?', [idx]);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute('SELECT idx, name, description FROM rms_permissions');
      return rows;
    });
    rows.map(value => {
      RmsPermissionsRepository.nameToIdx[value.name] = value.idx;
      RmsPermissionsRepository.list.push(value);
    });
  }

  /**
   * 
   * @param {Array<string>} names 
   * @returns {Array<number>}
   */
  static findAllByNames(names) {
    return names && names.map(value => RmsPermissionsRepository.nameToIdx[value]);
  }
}

module.exports = RmsPermissionsRepository;