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
      (name, organization, r_idx, email, phone, parent_idx)
      VALUES 
      (?, ?, ?, ?, ?, ?);`;
    const params = [user.name, user.organization, user.r_idx, user.email, user.phone, user.parent_idx || null];

    try {
      const [result] = await this._getConn().execute(query, params);
      return {
        success: result.affectedRows > 0,
        insertId: result.insertId
      };
    } catch (error) {
      logger.error('[RmsUserRepository] createUser ERROR:', error);
      return { success: false, insertId: null };
    }
  }
  /**
   * 
   * @param {Array<import('../model/schema/user').RmsUserObject>} users
   */
  async createUsers(users) {
    const placeholders = users.map(() => "(?, ?, ?, ?, ?, ?)").join(", ");

    const query = `INSERT INTO rms_user 
      (name, organization, r_idx, email, phone, parent_idx)
      VALUES 
      ${placeholders};`;

    const params = users.flatMap(user => [
      user.name, user.organization, user.r_idx, user.email, user.phone, user.parent_idx || null
    ]);
    
    try {
      const [result] = await this._getConn().execute(query, params);
      return {
        success: result.affectedRows > 0,
        insertId: result.insertId
      };
    } catch (error) {
      logger.error('[RmsUserRepository] createUser ERROR:', error);
      return { success: false, insertId: null };
    }
  }

  /**
   * @param {import('../model/schema/user').RmsUserObject} user 
   * @param {number} parentIdx 상위계정 인덱스
   */
  async createSubAccount(user, parentIdx) {
    this.validatePositiveInteger(parentIdx, 'parentIdx');

    const parentUser = await this.findByIdx(parentIdx);
    if (!parentUser) {
      throw new Error(`NotFoundError Parent account not found: ${parentIdx}`);
    }

    const subUser = {
      ...user,
      email: parentUser.email,
      parent_idx: parentIdx
    };

    return this.createUser(subUser);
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
   * @param {number} userIdx - 사용자 인덱스
   * @param {number|string} permission - 권한 이름 또는 인덱스
   */
  async findUserByIdxAndPermission(userIdx, permission) {
    this.validatePositiveInteger(userIdx, 'userIdx');

    let permissionCondition = '';
    if (typeof permission === 'number') {
      this.validatePositiveInteger(permission, 'permission');
      permissionCondition = `rp.p_idx = ?`;
    } else {
      this.validateRequiredString(permission, 'permission');
      permissionCondition = `p.name = ?`;
    }

    const sql = `SELECT u.*
    FROM rms_user u
      JOIN rms_user_permissions up ON u.idx = up.u_idx
      JOIN rms_role_permissions rp ON up.rp_idx = rp.idx
      ${typeof permission === 'string' ? 'JOIN rms_permissions p ON rp.p_idx = p.idx' : ''}
    WHERE u.idx = ? AND ${permissionCondition}
    LIMIT 1;`;

    const params = typeof permission === 'string'
      ? [userIdx, permission]
      : [userIdx, permission];

    return this.findOne(sql, params);
  }

  /**
   * 
   * @param {number} parentIdx 상위계정 인덱스
   * @returns {Promise<Array<import('../model/schema/user').RmsUserObject>>}
   */
  async findSubAccountsByParentIdx(parentIdx) {
    this.validatePositiveInteger(parentIdx, 'parentIdx');
    const query = 'SELECT * FROM rms_user WHERE parent_idx = ?';
    const [rows] = await this._getConn().execute(query, [parentIdx]);
    return rows;
  }

  /**
   * 
   * @param {number} idx 
   * @returns {Promise<boolean>}
   */
  async hasSubAccounts(idx) {
    this.validatePositiveInteger(idx, 'idx');
    const query = 'SELECT COUNT(*) as count FROM rms_user WHERE parent_idx = ?';
    const [rows] = await this._getConn().execute(query, [idx]);
    return rows[0].count > 0;
  }

  /**
   * 계정 유형 확인
   * @param {number} idx 
   * @returns {Promise<'sub'|'parent'|'normal'>}
   */
  async getAccountType(idx) {
    this.validatePositiveInteger(idx, 'idx');

    const user = await this.findByIdx(idx);
    if (!user) return null;

    if (user.parent_idx) {
      return 'sub'; // 하위계정
    }

    const hasSubAccounts = await this.hasSubAccounts(idx);
    return hasSubAccounts ? 'parent' : 'normal';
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
   *  parent_idx: number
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
        u.parent_idx,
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
    WHERE u.idx = ?
    GROUP BY 
        u.idx,
        u.name,
        u.organization,
        u.email,
        u.phone,
        u.parent_idx,
        u.created_dt,
        u.updated_dt;`;
    const [rows] = await this._getConn().execute(query, [idx]);
    return rows[0];
  }

  /**
   * 
   * @param {string} email 
   * @returns 
   */
  async findByEmail(email) {
    const { error, value } = this.emailSchema.validate(email);
    if (error) {
      throw new TypeError('Invalid email format.');
    }

    return await this.findOne('SELECT * FROM rms_user WHERE email = ? AND parent_idx IS NULL', [value]);
  }

  /**
   * ID로 사용자 조회
   * @param {string} id 사용자 ID
   */
  async findById(id) {
    this.validateRequiredString(id, 'id');

    const query = `
    SELECT u.*
      FROM rms_user u
      JOIN rms_user_credential uc 
        ON u.idx = uc.u_idx
    WHERE uc.id = ?
    LIMIT 1`;

    return await this.findOne(query, [id]);
  }

  /**
   * 이메일로 모든 사용자 조회 (상위계정 및 하위계정)
   * @param {string} email 
   * @returns {Promise<Array<import('../model/schema/user').RmsUserObject>>}
   */
  async findAllByEmail(email) {
    const { error, value } = this.emailSchema.validate(email);
    if (error) {
      throw new TypeError('Invalid email format.');
    }

    const query = 'SELECT * FROM rms_user WHERE email = ?';
    const [rows] = await this._getConn().execute(query, [value]);
    return rows;
  }

  async findAllDefaultInfo() {
    const [rows] = await this._getConn().execute(
      `SELECT idx, name, r_idx, email, parent_idx 
      FROM rms_user 
      ORDER BY r_idx ASC, name ASC`
    );
    return rows;
  }

  async findALLOrganization() {
    const [rows] = await this._getConn().execute('SELECT DISTINCT `organization` FROM rms_user');
    return rows;
  }

  /**
   * 
   * @param {number|string} permission 
   * @returns {Promise<Array<import('../model/schema/user').RmsUserObject>>} 
   */
  async findAllByPermission(permission) {
    let where = 'WHERE 1 = 0';
    if (typeof permission === 'number') {
      this.validatePositiveInteger(permission, 'permission');
      where = `WHRER rp.p_idx = ?`;
    }
    else {
      this.validateRequiredString(permission, 'permission');
      where = `JOIN rms_permissions p ON rp.p_idx = p.idx WHERE p.name = ?`;
    }

    const sql = `SELECT DISTINCT u.*
      FROM rms_user u
        JOIN rms_user_permissions up ON u.idx = up.u_idx
        JOIN rms_role_permissions rp ON up.rp_idx = rp.idx
        ${where}
      ORDER BY u.idx;`;

    const [rows] = await this._getConn().execute(sql, [permission]);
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
   * @param {number} idx
   * @param {import('../model/schema/user').RmsUserObject} data 
   */
  updateSub(idx, data) {
    this.validatePositiveInteger(idx, 'idx');

    const query = `UPDATE rms_user 
      SET name = ?, organization = ?, r_idx = ?, phone = ?, parent_idx = ?
      WHERE idx = ?`;
    const params = [
      data.name,
      data.organization,
      data.r_idx,
      data.phone,
      data.parent_idx,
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
}

module.exports = RmsUserRepository;