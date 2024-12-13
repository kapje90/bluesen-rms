const BaseRepository = require('../model/base/repository');
const { RmsRegistrationToken } = require('../model/schema/registrationToken');
const crypto = require('crypto');

/**
 * @extends {BaseRepository<import("../model/schema/registrationToken").RmsRegistrationToken>}
 */
class RmsRegistrationTokenRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsRegistrationToken);
  }

  /**
   * 새로운 등록 토큰 생성
   * @param {number} u_idx 사용자 인덱스
   * @param {string} email 이메일
   * @returns {Promise<{success: boolean, token: string}>}
   */
  async createToken(u_idx, email) {
    const token = crypto.randomBytes(16);
    const expires_at = new Date(Date.now() + 24 * 60 * 60 * 1000);

    const query = `INSERT INTO rms_registration_token 
      (token, u_idx, email, expires_at, is_used)
      VALUES (?, ?, ?, ?, ?)`;

    const params = [token, u_idx, email, expires_at, false];
    const success = await this.executeUpdate(query, params);

    return {
      success,
      token: token.toString('hex')
    };
  }

  /**
   * 토큰으로 정보 조회
   * @param {string} hexToken hex 문자열 토큰
   */
  async findByToken(hexToken) {
    const token = Buffer.from(hexToken, 'hex');
    return await this.findOne(
      `SELECT rt.* FROM rms_registration_token rt
        LEFT JOIN rms_user u ON rt.u_idx = u.idx
        WHERE rt.token = ? 
          AND rt.is_used = 0 
          AND rt.expires_at > NOW()
          AND u.is_deleted = 0`,
      [token]
    );
  }

  /**
   * 이메일로 정보 조회
   * @param {string} email 이메일
   */
  async findByEmail(email) {
    return await this.findOne(
      `SELECT rt.* FROM rms_registration_token rt
        LEFT JOIN rms_user u ON rt.u_idx = u.idx
        WHERE rt.email = ? 
          AND rt.is_used = 0 
          AND rt.expires_at > NOW()
          AND u.is_deleted = 0`,
      [email]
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
      'UPDATE rms_registration_token SET is_used = 1 WHERE token = ? AND is_used = 0',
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
      'UPDATE rms_registration_token SET is_used = 1 WHERE u_idx = ? AND is_used = 0',
      [uIdx]
    );
  }

  /**
   * 만료된 토큰 정리
   * @returns {Promise<boolean>}
   */
  async cleanExpiredTokens() {
    return await this.executeUpdate(
      'DELETE FROM rms_registration_token WHERE expires_at < NOW() OR is_used = 1'
    );
  }
}

module.exports = RmsRegistrationTokenRepository;