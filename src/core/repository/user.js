const BaseRepository = require('../model/base/repository');
const { RmsUser } = require('../model/schema/user');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/user").RmsUser>}
 */
class RmsUserRepository extends BaseRepository {
  allowedSortColumns = ['idx', 'name', 'email', 'organization', 'phone', 'created_at', 'updated_at'];

  constructor(conn) {
    super(conn, RmsUser);
    this.emailSchema = Joi.string().email().max(255);
  }

  /**
   * 
   * @param {import('../model/schema/user').RmsUserObject} user 
   */
  async createUser(user) {
    const query = `INSERT INTO rms_user 
      (name, organization, r_idx, email, phone)
      VALUES 
      (?, ?, ?, ?, ?);`;
    const params = [user.name, user.organization, user.r_idx, user.email, user.phone];
    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {number} idx 
   * @returns 
   */
  async findByIdx(idx) {
    this.validatePositiveInteger(idx, 'idx');
    return await this.findOne('SELECT * FROM rms_user WHERE idx = ?', [idx]);
  }

  /**
   * 
   * @param {number} idx 
   * @returns {Promise<undefined| {
   *  idx: string
   *  name: string
   *  organization: string
   *  r_idx: number
   *  email: string
   *  phone: string
   *  is_deleted: number
   *  created_dt: Date
   *  updated_dt: Date
   *  permissions: string
   * }>}
   */
  async findWithPermissionsByIdx(idx) {
    this.validatePositiveInteger(idx, 'idx');
    const query = `
    SELECT 
        u.idx,
        u.name,
        u.organization,
        u.r_idx,
        u.email,
        u.phone,
        u.is_deleted,
        u.created_dt,
        u.updated_dt,
        COALESCE(
            JSON_ARRAYAGG(
                JSON_OBJECT(
                    'idx', p.idx,
                    'name', p.name,
                    'description', p.description
                )
            ),
            JSON_ARRAY()
        ) as permissions
    FROM rms_user u
    LEFT JOIN rms_user_permissions up ON u.idx = up.u_idx
    LEFT JOIN rms_role_permissions rp ON up.rp_idx = rp.idx
    LEFT JOIN rms_permissions p ON rp.p_idx = p.idx
    WHERE u.idx = ? AND u.is_deleted = 0
    GROUP BY 
        u.idx,
        u.name,
        u.organization,
        u.email,
        u.phone,
        u.is_deleted,
        u.created_dt,
        u.updated_dt;`;
    const [rows] = await this._getConn().execute(query, [idx]);
    return rows[0];
  }

  /**
   * 
   * @param {string} email 
   * @param {boolean} [isDeleted=false] 
   * @returns 
   */
  async findByEmail(email, isDeleted = false) {
    const { error, value } = this.emailSchema.validate(email);
    if (error) {
      throw new TypeError('Invalid email format.');
    }
    if (typeof isDeleted !== 'boolean') throw new TypeError('Invalid isDeleted format.');

    return await this.findOne('SELECT * FROM rms_user WHERE email = ? AND is_deleted = ?', [value, isDeleted]);
  }

  async findAllDefaultInfo() {
    const [rows] = await this._getConn().execute('SELECT idx, name, r_idx, email FROM rms_user WHERE is_deleted = 0');
    return rows;
  }

  async findALLOrganization() {
    const [rows] = await this._getConn().execute('SELECT DISTINCT `organization` FROM rms_user WHERE is_deleted = 0');
    return rows;
  }

  /**
   * 
   * @param {number} idx
   * @param {import('../model/schema/user').RmsUserObject} data 
   */
  update(idx, data) {
    this.validatePositiveInteger(idx, 'idx');

    const query = `UPDATE rms_user 
      SET name = ?, organization = ?, r_idx = ?, email = ?, phone = ?
      WHERE idx = ?`;
    const params = [
      data.name,
      data.organization,
      data.r_idx,
      data.email,
      data.phone,
      idx
    ];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {string} email
   * @param {import('../model/schema/user').RmsUserObject} data 
   */
  updateByEmail(email, data) {
    this.validateRequiredString(email, 'email');

    const query = `UPDATE rms_user 
      SET name = ?, organization = ?, r_idx = ?, email = ?, phone = ?
      WHERE email = ?`;
    const params = [
      data.name,
      data.organization,
      data.r_idx,
      data.email,
      data.phone,
      email
    ];

    return this.executeUpdate(query, params);
  }


  /**
   * 
   * @param {number|Array<number>} idx 
   * @returns 
   */
  withdrawal(idx) {
    if (Array.isArray(idx)) {
      this.validatePositiveIntegerArray(idx, 'idx');

      const query = `UPDATE rms_user
      SET is_deleted = 1
      WHERE idx IN (${idx.map(_ => '?').join(', ')}) 
        AND is_deleted = 0`;

      return this.executeUpdate(query, idx);
    }
    else {
      this.validatePositiveInteger(idx, 'idx');

      const query = `UPDATE rms_user
      SET is_deleted = 1
      WHERE idx = ? AND is_deleted = 0`;
      const parmas = [idx];

      return this.executeUpdate(query, parmas);
    }
  }

  /**
   * 사용자 삭제
   * @param {number|Array<number>} idx
   * @returns {Promise}
   */
  delete(idx) {
    if (Array.isArray(idx)) {
      this.validatePositiveIntegerArray(idx, 'idx');

      const query = `DELETE FROM rms_user 
        WHERE idx IN (${idx.map(_ => '?').join(', ')})`;

      return this.executeUpdate(query, idx);
    }
    else {
      this.validatePositiveInteger(idx, 'idx');

      const query = `DELETE FROM rms_user 
        WHERE idx = ?`;
      const params = [idx];

      return this.executeUpdate(query, params);
    }
  }

  /**
   * 
   * @param {number|string} idxOrEmail
   */
  reactivate(idxOrEmail) {
    if (typeof idxOrEmail === 'number') {
      this.validatePositiveInteger(idxOrEmail, 'idxOrEmail');

      const query = `UPDATE rms_user
        SET is_deleted = 0
        WHERE idx = ? AND is_deleted = 1`;
      const parmas = [idx];

      return this.executeUpdate(query, parmas);
    }
    else if (typeof idxOrEmail === 'string') {
      this.validateRequiredString(idxOrEmail, 'idxOrEmail');

      const query = `UPDATE rms_user
        SET is_deleted = 0
        WHERE email = ? AND is_deleted = 1`;
      const parmas = [idxOrEmail];

      return this.executeUpdate(query, parmas);
    }

  }
}

module.exports = RmsUserRepository;