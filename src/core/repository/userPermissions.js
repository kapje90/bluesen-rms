const BaseRepository = require('../model/base/repository');
const { RmsUserPermissions, RmsUserPermissionsObject } = require('../model/schema/userPermissions');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/userPermissions").RmsUserPermissions>}
 */
class RmsUserPermissionsepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsUserPermissions);
  }

  /**
   * 
   * @param {number} uIdx 
   * @param {number} rIdx 
   * @param {Array<number>} permissions 
   */
  create(uIdx, rIdx, permissions) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    this.validatePositiveInteger(rIdx, 'rIdx');
    this.validatePositiveIntegerArray(permissions, 'permissions');

    const query = `INSERT INTO rms_user_permissions (u_idx, rp_idx)
      SELECT ?, rp.idx
      FROM rms_role_permissions rp
      WHERE rp.r_idx = ?
      AND rp.p_idx IN (${permissions.map(_ => '?').join(', ')});`;
    const params = [uIdx, rIdx, ...permissions];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {number} uIdx 
   */
  delete(uIdx) {
    this.validatePositiveInteger(uIdx, 'uIdx');

    const query = `DELETE FROM rms_user_permissions WHERE u_idx = ?;`;
    const params = [uIdx];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {number} uIdx 
   * @returns {Promise<Array<number>>}
   */
  async findPermissionsByUIdx(uIdx) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    const query = `SELECT rp.p_idx AS permission_idx
      FROM rms_user u
      LEFT JOIN rms_user_permissions up ON u.idx = up.u_idx
      LEFT JOIN rms_role_permissions rp ON rp.idx = up.rp_idx
      WHERE u.idx = ?`;

    const [rows] = await this._getConn().execute(query, [uIdx]);
    return rows.map((value) => value.permission_idx);
  }
}

module.exports = RmsUserPermissionsepository;