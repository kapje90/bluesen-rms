const BaseRepository = require('../model/base/repository');
const { RmsVerificationCode } = require('../model/schema/verificationCode');
const { v4: uuidv4 } = require('uuid');

/**
 * @extends {BaseRepository<import("../model/schema/verificationCode").RmsVerificationCode>}
 */
class RmsVerificationCodeRepository extends BaseRepository {
  static get PURPOSE_FIND_ID() {
    return 'findId';
  }

  static get PURPOSE_RESET_PASSWORD() {
    return 'resetPassword';
  }

  constructor(conn) {
    super(conn, RmsVerificationCode);
  }

  /**
   * 새로운 검증 코드 생성
   * @param {string} purpose 코드의 목적
   * @param {string} plainCode 평문 검증 코드
   * @returns {Promise<{success: boolean, request_id: string}>}
   */
  async createCode(purpose, uIdx, plainCode) {
    this.validateRequiredString(purpose, 'purpose');
    this.validatePositiveInteger(uIdx, 'uIdx');
    this.validateRequiredString(plainCode, 'plainCode');
    
    const request_id = uuidv4();
    const hashedCode = await RmsVerificationCode.hashCode(plainCode);

    const query = `INSERT INTO rms_verification_code 
      (request_id, purpose, u_idx, code)
      VALUES (?, ?, ?, ?)`;

    const params = [request_id, purpose, , uIdx, hashedCode];
    const success = await this.executeUpdate(query, params);

    return {
      success,
      request_id
    };
  }

  expireCode(uIdx, purpose) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    this.validateRequiredString(purpose, 'purpose');
    const query = `UPDATE rms_verification_code 
      SET expires_at = NOW() 
      WHERE u_idx = ? AND purpose = ?
        AND expires_at > NOW();`;
    const params = [uIdx, purpose];

    return this.executeUpdate(query, params);
  }

  /**
   * 요청 ID와 목적으로 검증 코드 조회
   * @param {string} request_id 요청 ID
   * @param {string} purpose 코드의 목적
   */
  async findByRequestIdAndPurpose(request_id, purpose) {
    this.validateRequiredString(request_id, 'request_id');
    this.validateRequiredString(purpose, 'purpose');
  
    return await this.findOne(
      `SELECT * FROM rms_verification_code
       WHERE request_id = ? AND purpose = ?`,
      [request_id, purpose]
    );
  }

  /**
   * 목적에 따른 검증 코드 조회
   * @param {string} purpose 코드의 목적
   * @returns {Promise<import("../model/schema/verificationCode").RmsVerificationCodeObject[]>}
   */
  async findByPurpose(purpose) {
    this.validateRequiredString(purpose, 'purpose');

    return await this.find(
      `SELECT * FROM rms_verification_code
       WHERE purpose = ? AND is_checked = 0 AND expires_at > NOW()`,
      [purpose]
    );
  }

  /**
   * 검증 코드 검증 및 확인 완료 처리
   * @param {string} request_id 요청 ID
   * @param {string} purpose 코드의 목적
   * @param {string} plainCode 평문 검증 코드
   * @returns {Promise<{success: boolean, isValid: boolean, isExpired: boolean}>}
   */
  async verifyAndMarkAsChecked(request_id, purpose, plainCode) {
    const code = await this.findByRequestIdAndPurpose(request_id, purpose);
    
    if (!code) {
      return { success: false, isValid: false, isExpired: true };
    }
    
    const isExpired = code.isExpired; // getter 사용
    
    if (isExpired) {
      return { success: false, isValid: false, isExpired: true };
    }
    
    const isValid = await code.verifyCode(plainCode);
    
    if (isValid) {
      const success = await this.markAsChecked(request_id, purpose);
      return { success, isValid: true, isExpired: false };
    }
    
    return { success: false, isValid: false, isExpired: false };
  }

  /**
   * 검증 코드 확인 완료 처리
   * @param {string} request_id 요청 ID
   * @param {string} purpose 코드의 목적
   * @returns {Promise<boolean>}
   */
  async markAsChecked(request_id, purpose) {
    this.validateRequiredString(request_id, 'request_id');
    this.validateRequiredString(purpose, 'purpose');

    return await this.executeUpdate(
      'UPDATE rms_verification_code SET is_checked = 1 WHERE request_id = ? AND purpose = ? AND is_checked = 0',
      [request_id, purpose]
    );
  }

  /**
   * 만료된 검증 코드 정리
   * @returns {Promise<boolean>}
   */
  async cleanExpiredCodes() {
    return await this.executeUpdate(
      'DELETE FROM rms_verification_code WHERE expires_at < NOW() OR is_checked = 1'
    );
  }
  
  /**
   * 특정 목적의 이전 코드들 만료 처리
   * @param {string} purpose 코드의 목적
   * @returns {Promise<boolean>}
   */
  async expireCodesByPurpose(purpose) {
    this.validateRequiredString(purpose, 'purpose');

    return await this.executeUpdate(
      'UPDATE rms_verification_code SET is_checked = 1 WHERE purpose = ? AND is_checked = 0',
      [purpose]
    );
  }
}

module.exports = RmsVerificationCodeRepository;