const BaseRepository = require('../model/base/repository');
const { RmsPasswordResetToken } = require('../model/schema/passwordResetToken');
const crypto = require('crypto');

/**
 * @extends {BaseRepository<import("../model/schema/passwordResetToken").RmsPasswordResetToken>}
 */
class RmsPasswordResetTokenRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsPasswordResetToken);
  }

  /**
   * 새로운 등록 토큰 생성
   * @param {number} uIdx 사용자 인덱스
   * @param {string} email 이메일
   * @returns {Promise<{success: boolean, token: string}>}
   */
  async createToken(uIdx, email) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    this.validateRequiredString(email, 'email');

    const token = crypto.randomBytes(16);
    const expires_at = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const query = `INSERT INTO rms_password_reset_token 
      (token, u_idx, email, expires_at, is_used)
      VALUES (?, ?, ?, ?, ?)`;

    const params = [token, uIdx, email, expires_at, false];
    const success = await this.executeUpdate(query, params);

    return {
      success,
      token: token.toString('hex')
    };
  }

  expireTokens(uIdx) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    const query = `UPDATE rms_password_reset_token 
      SET expires_at = created_dt 
      WHERE u_idx = ?
        AND expires_at > created_dt;`;
    const params = [uIdx];

    return this.executeUpdate(query, params);
  }

  /**
   * 토큰으로 정보 조회
   * @param {string} hexToken hex 문자열 토큰
   * @returns {Promise<{
   *  token: BinaryData,
   *  u_idx: number,
   *  email: string,
   *  expires_at: Date,
   *  is_used: boolean,
   *  created_dt: Date,
   *  updated_dt: Date,
   *  isExpired: boolean,
   * }>}
   */
  async findByToken(hexToken) {
    const token = Buffer.from(hexToken, 'hex');
    const [row] = await this._getConn().execute(
      `SELECT rt.*, (rt.expires_at <= NOW() OR rt.is_used = 1) as isExpired
        FROM rms_password_reset_token rt
        LEFT JOIN rms_user u ON rt.u_idx = u.idx
        WHERE rt.token = ?`,
      [token]
    );

    return row[0]
  }

  /**
   * 이메일로 정보 조회
   * @param {string} email 이메일
   */
  async findByEmail(email) {
    return await this.findOne(
      `SELECT rt.* FROM rms_password_reset_token rt
        LEFT JOIN rms_user u ON rt.u_idx = u.idx
        WHERE rt.email = ? 
          AND rt.is_used = 0 
          AND rt.expires_at > NOW()`,
      [email]
    );
  }

  /**
   *  사용자 인덱스로 정보 조회
   * @param {number} uIdx 사용자 인덱스
   */
  async findByUIdx(uIdx) {
    return await this.findOne(
      `SELECT rt.* FROM rms_password_reset_token rt
        LEFT JOIN rms_user u ON rt.u_idx = u.idx
        WHERE rt.u_idx = ? 
          AND rt.is_used = 0 
          AND rt.expires_at > NOW()`,
      [uIdx]
    );
  }

  /**
   * 토큰 사용 완료 처리
   * @param {string} hexToken hex 문자열 토큰
   * @returns {Promise<boolean>}
   */
  async markAsUsed(hexToken) {
    const token = Buffer.from(hexToken, 'hex');
    return await this.executeUpdate(
      'UPDATE rms_password_reset_token SET is_used = 1 WHERE token = ? AND is_used = 0',
      [token]
    );
  }

  /**
   * 토큰 사용 완료 처리
   * @param {number} uIdx
   * @returns {Promise<boolean>}
   */
  async markAsUsedByUIdx(uIdx) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    return await this.executeUpdate(
      'UPDATE rms_password_reset_token SET is_used = 1 WHERE u_idx = ? AND is_used = 0',
      [uIdx]
    );
  }

  /**
   * 만료된 토큰 정리
   * @returns {Promise<boolean>}
   */
  async cleanExpiredTokens() {
    return await this.executeUpdate(
      'DELETE FROM rms_password_reset_token WHERE expires_at < NOW() OR is_used = 1'
    );
  }
}

module.exports = RmsPasswordResetTokenRepository;