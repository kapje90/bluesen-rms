const BaseRepository = require('../model/base/repository');
const { RmsDeviceUser, RmsDeviceUserObject } = require('../model/schema/deviceUser');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/deviceUser").RmsDeviceUser>}
 */
class RmsDeviceUserRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsDeviceUser);
    this.nameSchema = Joi.string().min(1).max(50);
  }

  /**
   * 
   * @param {number} dIdx 
   * @param {Array<number>} uIdxList 
   */
  create(dIdx, uIdxList) {
    this.validatePositiveInteger(dIdx, 'dIdx');
    this.validatePositiveIntegerArray(uIdxList, 'uIuIdxListdx');

    const params = uIdxList.flatMap(value => [dIdx, value]);
    const query = `INSERT INTO rms_device_user (d_idx, u_idx)
      VALUES ${Array(Math.floor(params.length/2)).fill('(?, ?)').join(', ')} ON DUPLICATE KEY UPDATE d_idx = d_idx`;

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {number} dIdx 
   */
  delete(dIdx) {
    this.validatePositiveInteger(dIdx, 'dIdx');

    const query = `DELETE FROM rms_device_user WHERE d_idx = ?;`
    const params = [dIdx];

    return this.executeUpdate(query, params);
  }

  async findAllUserByDeviceSrn(srn) {
    this.validateRequiredString(srn, 'srn');
    const query = `SELECT u.idx, u.name, u.email
      FROM rms_device d
        INNER JOIN rms_device_user du ON d.idx = du.d_idx
        INNER JOIN rms_user u ON du.u_idx = u.idx
      WHERE 
        d.srn = ? 
        AND u.is_deleted = 0
      ORDER BY 
        u.name ASC;`;

    const params = [srn];
    const [rows] = await this._getConn().execute(query, params);
    return rows;
  }

  async findAllDeviceByUIdx(uIdx) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    const query = `SELECT d.srn, d.address
      FROM rms_user u
        INNER JOIN rms_device_user du ON u.idx = du.u_idx
          INNER JOIN rms_device d ON du.d_idx = d.idx
      WHERE 
        u.idx = ? 
        AND u.is_deleted = 0
      ORDER BY 
        d.created_dt DESC;`;
    const params = [uIdx];
    const [rows] = await this._getConn().execute(query, params);
    return rows;
  }
}

module.exports = RmsDeviceUserRepository;