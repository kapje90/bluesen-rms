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


  static get SUPER_ADMIN() {
    return 'SUPER_ADMIN';
  }

  static get ADMIN() {
    return 'ADMIN';
  }

  static get USER() {
    return 'USER';
  }

  static get SUPER_ADMIN_IDX() {
    return RmsRolesRepository.nameToIdx[RmsRolesRepository.SUPER_ADMIN] ?? 1;
  }

  static get ADMIN_IDX() {
    return RmsRolesRepository.nameToIdx[RmsRolesRepository.ADMIN] ?? 2;
  }

  static get USER_IDX() {
    return RmsRolesRepository.nameToIdx[RmsRolesRepository.USER] ?? 3;
  }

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