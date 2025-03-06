const AbstractBaseModel = require('../base/schema');
const bcrypt = require('bcrypt');
const Joi = require('joi');

/**
 * @typedef {Object} RmsVerificationCodeObject
 * @property {string} request_id - UUID 형식의 요청 ID
 * @property {string} purpose - 검증 코드를 사용하는 목적
 * @property {string} u_idx - 사용자 인덱스
 * @property {string} code - 해쉬된 코드 값
 * @property {Date} expires_at - 만료 시간
 * @property {boolean} is_checked - 확인 완료 여부
 */

class RmsVerificationCode extends AbstractBaseModel {
  get isExpired() {
    const now = new Date();
    return now >= this.expires_at || this.is_checked;
  }

  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {string} */
    this.request_id = validatedData.request_id;

    /** @type {string} */
    this.u_idx = validatedData.u_idx;

    /** @type {number} */
    this.purpose = validatedData.purpose;

    /** @type {string} */
    this.code = validatedData.code;

    /** @type {Date} */
    this.expires_at = validatedData.expires_at;

    /** @type {boolean} */
    this.is_checked = validatedData.is_checked;
  }

  static schema = Joi.object({
    request_id: Joi.string().uuid().required(),
    purpose: Joi.string().max(15).required(),
    u_idx: Joi.number().integer().positive().required(),
    code: Joi.string().max(60).required(),
    expires_at: Joi.date().required(),
    is_checked: Joi.boolean().required()
  });

  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        return `${detail.path[0]}: ${detail.message}`;
      });
      throw new TypeError(`Invalid RmsVerificationCode data: ${errors.join(', ')}`);
    }

    return value;
  }

  /**
  * 코드를 bcrypt로 해시하는 함수
  * @param {string} code - 해시할 코드
  */
  static async hashCode(code) {
    const saltRounds = 10;
    return await bcrypt.hash(code, saltRounds);
  }

  /**
   * 코드를 검증하는 메서드
   * @param {string} plainTextCode - 평문 코드
   * @returns {Promise<boolean>} 검증 결과
   */
  verifyCode(plainTextCode) {
    return bcrypt.compare(plainTextCode, this.code);
  }

  toJSON() {
    return {
      request_id: this.request_id,
      purpose: this.purpose,
      u_idx: this.u_idx,
      code: this.code,
      expires_at: this.expires_at,
      is_checked: this.is_checked
    };
  }
}

module.exports = {
  RmsVerificationCodeObject: null,
  RmsVerificationCode: RmsVerificationCode,
};