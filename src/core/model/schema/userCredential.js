const AbstractBaseModel = require('../base/schema');
const bcrypt = require('bcrypt');
const Joi = require('joi');

/**
 * @typedef {Object} RmsUserCredentialObject
 * @property {number} u_idx
 * @property {string} id
 * @property {string} pw
 * @property {Date} [created_dt]
 * @property {Date} [updated_dt]
 */

class RmsUserCredential extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);
    
    /** @type {number} */
    this.u_idx = validatedData.u_idx;

    /** @type {string} */
    this.id = validatedData.id;

    /** @type {string} */
    this.pw = validatedData.pw;

    /** @type {Date=} */
    this.created_dt = validatedData.created_dt;

    /** @type {Date=} */
    this.updated_dt = validatedData.updated_dt;
  }


  static schema = Joi.object({
    u_idx: Joi.number().integer().positive().required(),
    id: Joi.string().pattern(/^[A-Za-z0-9@$!%*?&.]+$/).min(6).max(255).required(),
    pw: Joi.string().pattern(/^\$2[ayb]\$[0-9]{2}\$[A-Za-z0-9./]{53}$/).required().messages({
      'string.pattern.base': 'must be a valid bcrypt hash'
    }),
    created_dt: Joi.date().optional(),
    updated_dt: Joi.date().optional()
  });

  /**
   * @param {RmsUserCredentialObject} data 
   * @returns {RmsUserCredentialObject}
   * @throws {TypeError}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.type === 'number.positive') {
          message = 'must be a positive integer';
        } else if (detail.type === 'date.base') {
          message = 'must be a valid date';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsUserCredential data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      u_idx: this.u_idx,
      id: this.id,
      pw: this.pw,
      created_dt: this.created_dt,
      updated_dt: this.updated_dt,
    };
  }

  /**
  * 비밀번호를 bcrypt로 해시하는 함수
  * @param {string} password - 해시할 비밀번호
  */
  static async hashPassword(password) {
    const saltRounds = 10;
    return await bcrypt.hash(password, saltRounds);
  }

  /**
   * 비밀번호를 검증하는 메서드
   * @param {string} plainTextPassword - 평문 비밀번호
   */
  verifyPassword(plainTextPassword) {
    return bcrypt.compare(plainTextPassword, this.pw);
  }

  /**
   * 비밀번호를 변경하는 메서드
   * @param {string} newPassword - 새 비밀번호 (평문)
   */
  async changePassword(newPassword) {
    this.pw = await RmsUserCredential.hashPassword(newPassword);
  }
}

// RmsUserCredential.hashPassword('Superadmin0825!@').then(value => console.log(value))

module.exports = {
  /**
   * @type {RmsUserCredentialObject}
   */
  RmsUserCredentialObject: null,
  RmsUserCredential: RmsUserCredential,
};