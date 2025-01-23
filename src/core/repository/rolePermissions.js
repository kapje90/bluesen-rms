const BaseRepository = require('../model/base/repository');
const { RmsRolePermissions } = require('../model/schema/rolePermissions');

/**
 * @extends {BaseRepository<import("../model/schema/rolePermissions").RmsRolePermissions>}
 */
class RmsRolePermissionsRepository extends BaseRepository {
  /**
   * @type {Object<number, number>}
   */
  static rIdxToIdx = {};
  /**
   * @type {Object<number, number>}
   */
  static pIdxToIdx = {};
  /**
   * @type {Array<{idx: number, r_idx: number, p_idx: number}>}
   */
  static list = [];
  
  constructor(conn) {
    super(conn, RmsRolePermissions);
  }

  static async init() {
    const { withTransaction } = require('../../../config/db');
    await withTransaction(async (conn) => {
      const [rows] = await conn.execute('SELECT idx, r_idx, p_idx FROM rms_role_permissions');
      rows.map(value => {
        RmsRolePermissionsRepository.rIdxToIdx[value.r_idx] = value.idx;
        RmsRolePermissionsRepository.pIdxToIdx[value.p_idx] = value.idx;
        RmsRolePermissionsRepository.list.push(value);
      });
    });
  }
}

module.exports = RmsRolePermissionsRepository;