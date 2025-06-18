const Joi = require('joi');
const logger = require('../../../logger');

const BaseRepository = require('../model/base/repository');
const { RmsSession, RmsSessionObject } = require('../model/schema/session');

/**
 * @extends {BaseRepository<import("../model/schema/session").RmsSession>}
 */
class RmsSessionRepository extends BaseRepository {
  allowedSortColumns = ['id', 'u_idx', 'created_dt', 'current_id', 'activation', 'logout', 'expires_at', 'updated_dt'];

  constructor(conn) {
    super(conn, RmsSession);
    this.sortSchema = Joi.array().items(
      Joi.object({
        column: Joi.string().valid(...this.allowedSortColumns),
        direction: Joi.string().valid('asc', 'desc')
      })
    );
  }

  /**
   * 
   * @param {RmsSessionObject} sessionData 
   * @returns 
   */
  async createInactiveSession(sessionData) {
    return this.createSession({ ...sessionData, activation: false, logout: false });
  }

  /**
   * 
   * @param {RmsSessionObject} sessionData 
   * @returns 
   */
  async createSession(sessionData) {
    const validatedData = RmsSession.validate(sessionData);
    const query = `
      INSERT INTO rms_session 
      (id, u_idx, created_info, current_id, updated_info, activation, logout, expires_at) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const params = [
      validatedData.id,
      validatedData.u_idx,
      validatedData.created_info || '',
      validatedData.current_id,
      validatedData.updated_info || '',
      validatedData.activation ? 1 : 0,
      validatedData.logout ? 1 : 0,
      validatedData.expires_at
    ];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {string} id 
   * @param {string} info 
   * @returns 
   */
  async activateSession(id, info) {
    return await this.executeUpdate(
      `UPDATE rms_session SET updated_info = ?, activation = ? WHERE id = ?`,
      [info, 1, id]
    );
  }

  /**
   * 
   * @param {string} id 
   * @returns 
   */
  async isSessionActive(id) {
    this.validateUUID(id);
    const [rows] = await this._getConn().execute('SELECT activation FROM rms_session WHERE id = ?', [id]);
    return {
      hasSession: rows[0] ? true : false,
      sessionActive: rows[0] && rows[0].activation ? true : false,
    };
  }

  /**
   * 
   * @param {string} id 
   * @param {string} info 
   * @returns 
   */
  async logout(id, info) {
    return await this.executeUpdate(
      `UPDATE rms_session SET updated_info = ?, logout = ? WHERE id = ?`,
      [info, 1, id]
    );
  }

  /**
   * 
   * @param {string} id 
   * @param {string} token 
   * @param {string} info 
   * @returns 
   */
  async registFCMToken(id, token, info) {
    try {
      await this.executeUpdate(
        `UPDATE rms_session SET updated_info = ?, fcm_token = NULL WHERE fcm_token = ? AND id != ?`,
        [info, token, id]
      );
    } catch (err) {
      logger.error('registFCMToken', err);
    }

    return await this.executeUpdate(
      `UPDATE rms_session SET updated_info = ?, fcm_token = ? WHERE id = ?`,
      [info, token, id]
    );
  }

  /**
   * 
   * @param {Array<string>} tokens
   * @returns 
   */
  async removeFCMTokens(tokens) {
    return await this.executeUpdate(
      `UPDATE rms_session SET fcm_token = NULL WHERE fcm_token IS NOT NULL AND fcm_token IN (${tokens.map(value => '?').join(', ')})`,
      tokens
    );
  }

  /**
   * 
   * @param {string} id 
   * @param {string|null} token 
   * @param {boolean} onoff 
   * @param {string} info 
   * @returns 
   */
  async updateFCM(id, token, onoff, info) {
    return await this.executeUpdate(
      `UPDATE rms_session SET updated_info = ?, fcm_token = ?, fcm_activation = ? WHERE id = ?`,
      [info, token, onoff ? 1 : 0, id]
    );
  }

  /**
   * 
   * @returns {Promise<Array<{fcm_token:string}>>}
   */
  async findFCMTokensAsActivteSession() {
    const query = `SELECT DISTINCT fcm_token FROM rms_session 
    WHERE fcm_token IS NOT NULL 
      AND fcm_activation = 1 
      AND logout = 0 
      AND expires_at > NOW()`;

    const [rows] = await this._getConn().execute(query, []);
    return rows;
  }

  /**
   * 
   * @param {number} uIdx 
   * @returns {Promise<Array<{fcm_token:string}>>}
   */
  async findFCMTokensAsActivteSessionByUIdx(uIdx) {
    this.validatePositiveInteger(uIdx);
    const query = `SELECT DISTINCT fcm_token FROM rms_session 
    WHERE fcm_token IS NOT NULL 
      AND u_idx = ?
      AND fcm_activation = 1 
      AND logout = 0 
      AND expires_at > NOW()`;

    const [rows] = await this._getConn().execute(query, [uIdx]);
    return rows;
  }

  /**
   * 
   * @param {number} uIdx 
   * @returns {Promise<Array<{fcm_token:string}>>}
   */
  async findFCMTokensAsActivteSessionByUIdxAndDesktop(uIdx) {
    this.validatePositiveInteger(uIdx);
    const query = `SELECT DISTINCT fcm_token FROM rms_session 
    WHERE fcm_token IS NOT NULL 
      AND u_idx = ?
      AND fcm_activation = 1 
      AND logout = 0 
      AND expires_at > NOW()
      AND JSON_EXTRACT(updated_info, '$.isMobile') = false
      AND JSON_EXTRACT(updated_info, '$.browser') != 'Dart'`;

    const [rows] = await this._getConn().execute(query, [uIdx]);
    return rows;
  }

  /**
   * 
   * @param {Array<number>} uIdx 
   * @returns {Promise<Array<{fcm_token:string}>>}
   */
  async findFCMTokensAsActivteSessionByUIdxes(uIdx) {
    this.validatePositiveIntegerArray(uIdx);
    const query = `SELECT DISTINCT fcm_token FROM rms_session 
    WHERE fcm_token IS NOT NULL 
      AND u_idx IN (${Array(uIdx.length).fill('?').join(', ')})
      AND fcm_activation = 1 
      AND logout = 0 
      AND expires_at > NOW()`;

    const [rows] = await this._getConn().execute(query, uIdx);
    return rows;
  }

  /**
   * 
   * @param {string} srn 
   * @param {string|number} alarmLevel 
   * @param {string} alarmItem 
   * @returns {Promise<Array<{fcm_token: string, u_idx: number}>>}
   */
  async findFCMTokensByDeviceSrnAndAlarmConfig(srn, alarmLevel, alarmItem) {
    this.validateRequiredString(srn, "srn");
    const query = `SELECT DISTINCT s.fcm_activation, s.fcm_token, s.u_idx 
    FROM rms_device d
    JOIN rms_device_user du ON d.idx = du.d_idx
    JOIN rms_session s ON du.u_idx = s.u_idx
    JOIN rms_user_setting us ON s.u_idx = us.u_idx AND us.key = 'alarm'
    WHERE d.srn = ?
      AND s.logout = 0
      AND s.expires_at > NOW()
      AND JSON_VALID(us.json) = 1
      AND JSON_CONTAINS(us.json, ?)
      AND JSON_CONTAINS(us.json, ?)`;
    const param = [srn, JSON.stringify(String(alarmLevel)), JSON.stringify(alarmItem)];

    const [rows] = await this._getConn().execute(query, param);
    return rows;
  }

  /**
   * 
   * @param {string} id 
   * @param {string} newCurrentId 
   * @param {string} parentId 
   * @param {string} info 
   * @returns 
   */
  async refreshToken(id, newCurrentId, parentId, info, expiresAt) {
    this.validateUUID(id);
    this.validateUUID(newCurrentId);
    this.validateUUID(parentId);

    const [currentSession] = await this._getConn().execute('SELECT current_id FROM rms_session WHERE id = ?', [id]);
    if (currentSession[0] && currentSession[0].current_id !== parentId) {
      logger.info(`session hijacking error log, session_id: ${id}, ip: ${info.ip}, current_session_id: ${currentSession[0].current_id}, token_parent: ${parentId}`);
      throw new Error('Possible session hijacking detected');
    }

    const query = 'UPDATE rms_session SET current_id = ?, activation = 0, updated_info = ?, expires_at = ? WHERE id = ?';
    const result = await this.executeUpdate(query, [newCurrentId, info, expiresAt, id]);

    return result;
  }

  /**
   * 
   * @param {string} id 
   * @returns 
   */
  async findSessionById(id) {
    this.validateUUID(id);
    const query = `
      SELECT * FROM rms_session 
      WHERE id = ?
      LIMIT 1
    `;
    return await this.findOne(query, [id]);
  }

  /**
   * 
   * @param {number} uIdx 
   * @returns 
   */
  findAllActiveSessionByUIdx(uIdx, page = 1, size = 10) {
    this.validatePositiveInteger(uIdx);
    const query = `
      SELECT * FROM rms_session 
      WHERE u_idx = ? AND activation = 1 AND logout = 0 AND expires_at > NOW()
      ORDER BY created_dt DESC
    `;
    return this.findAllPaginated(query, [uIdx], page, size);
  }

  /**
   * 
   * @param {string} id 
   * @returns {Promise<{fcm_token: string|null, fcm_activation: 0|1}|null>}
   */
  async findOnlyFCMById(id) {
    this.validateUUID(id);
    const query = `SELECT fcm_token, fcm_activation FROM rms_session WHERE id = ?`;
    const [rows] = await this._getConn().execute(query, [id]);
    return rows[0] ? rows[0] : null;
  }

  /**
   * 
   * @param {string} id 
   * @returns 
   */
  async findById(id) {
    this.validateUUID(id);
    return this.findOne('SELECT * FROM rms_session WHERE id = ?', [id]);
  }

  /**
   * 
   * @param {string} currentId 
   * @returns 
   */
  async findByCurrentId(currentId) {
    this.validateUUID(currentId);
    return this.findOne('SELECT * FROM rms_session WHERE current_id = ?', [currentId]);
  }

  /**
   * 
   * @param {number} uIdx 
   * @param {Object} options
   * @param {number} [options.offset=0]
   * @param {number} [options.limit=10]
   * @param {Array<{column: string, direction:"asc"|"desc"}>} [options.sort=[]]
   * @param {boolean} [options.activeOnly=false]
   * @returns 
   */
  async findByUIdx(uIdx, options = {}) {
    this.validatePositiveInteger(uIdx);
    const { offset = 0, limit = 10, sort = [], activeOnly = false } = options;
    this.validateNonNegativeInteger(offset);
    this.validatePositiveInteger(limit);

    let whereClause = 'WHERE u_idx = ?';
    const params = [uIdx];

    if (activeOnly) {
      whereClause += ' AND activation = 1 AND logout = 0 AND expires_at > NOW()';
    }

    const orderByClause = this.buildOrderByClause(sort);

    const query = `SELECT * FROM rms_session ${whereClause} ${orderByClause} LIMIT ? OFFSET ?`;
    const countQuery = `SELECT COUNT(*) as total FROM rms_session ${whereClause}`;

    const [rows] = await this._getConn().execute(query, [...params, limit, offset]);
    const [countRows] = await this._getConn().execute(countQuery, params);

    const sessions = rows.map(row => new RmsSession(row));
    return { sessions, total: countRows[0].total };
  }

  /**
   * 
   * @param {string} id 
   * @param {RmsSessionObject} sessionData 
   * @returns 
   */
  async update(id, sessionData) {
    const validatedData = RmsSession.validate({ id, ...sessionData });
    const query = `
      UPDATE rms_session 
      SET current_id = ?, updated_info = ?, activation = ?, logout = ?, expires_at = ?
      WHERE id = ?
    `;
    const params = [
      validatedData.current_id,
      validatedData.updated_info || '',
      validatedData.activation ? 1 : 0,
      validatedData.logout ? 1 : 0,
      validatedData.expires_at,
      id
    ];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {string} id 
   * @returns 
   */
  async delete(id) {
    this.validateUUID(id);
    return this.executeUpdate('DELETE FROM rms_session WHERE id = ?', [id]);
  }

  async deleteExpired() {
    return this.executeUpdate('DELETE FROM rms_session WHERE expires_at <= NOW()');
  }

  async executeUpdate(query, params) {
    const [result] = await this._getConn().execute(query, params);
    return result.affectedRows > 0;
  }

  buildOrderByClause(sort) {
    const { error, value } = this.sortSchema.validate(sort);
    if (error) {
      return '';
    }
    if (value.length > 0) {
      return 'ORDER BY ' + value.map(item =>
        `${item.column} ${item.direction.toUpperCase()}`
      ).join(', ');
    }
    return '';
  }
}

module.exports = RmsSessionRepository;