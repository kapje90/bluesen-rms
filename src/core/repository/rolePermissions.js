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
   * @type {Object<number, Array<number>}
   */
  static rIdxToPIdxList = {};
  /**
   * @type {Object<number, number>}
   */
  static pIdxToIdx = {};
  /**
   * @type {Object<number, Array<number>>}
   */
  static pIdxToRIdxList = {};
  /**
   * @type {Array<{idx: number, r_idx: number, p_idx: number}>}
   */
  static list = [];

  constructor(conn) {
    super(conn, RmsRolePermissions);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute('SELECT idx, r_idx, p_idx FROM rms_role_permissions');
      return rows;
    });
    rows.map(value => {
      RmsRolePermissionsRepository.rIdxToIdx[value.r_idx] = value.idx;

      if (!RmsRolePermissionsRepository.rIdxToPIdxList[value.r_idx])
        RmsRolePermissionsRepository.rIdxToPIdxList[value.r_idx] = [];
      RmsRolePermissionsRepository.rIdxToPIdxList[value.r_idx].push(value.p_idx);

      RmsRolePermissionsRepository.pIdxToIdx[value.p_idx] = value.idx;

      if (!RmsRolePermissionsRepository.pIdxToRIdxList[value.p_idx])
        RmsRolePermissionsRepository.pIdxToRIdxList[value.p_idx] = [];
      RmsRolePermissionsRepository.pIdxToRIdxList[value.p_idx].push(value.r_idx);

      RmsRolePermissionsRepository.list.push(value);
    });
  }
}

module.exports = RmsRolePermissionsRepository;