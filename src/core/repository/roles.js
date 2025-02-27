const BaseRepository = require('../model/base/repository');
const { RmsRoles, RmsRolesObject } = require('../model/schema/roles');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/roles").RmsRoles>}
 */
class RmsRolesRepository extends BaseRepository {
  /**
   * @type {Object<string, number>}
   */
  static nameToIdx = {};
  /**
   * @type {Object<number, string>}
   */
  static idxToDescription = {};
  constructor(conn) {
    super(conn, RmsRoles);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM rms_roles');
      return rows;
    });
    rows.map(value => {
      RmsRolesRepository.nameToIdx[value.name] = value.idx;
      RmsRolesRepository.idxToDescription[value.idx] = value.description;
    });
  }
}

module.exports = RmsRolesRepository;