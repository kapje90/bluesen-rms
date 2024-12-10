const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsDeviceUserObject
 * @property {number} d_idx
 * @property {number} u_idx
 */

class RmsDeviceUser extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.d_idx = validatedData.d_idx;

    /** @type {number} */
    this.u_idx = validatedData.u_idx;
  }

  static schema = Joi.object({
    d_idx: Joi.number().integer().positive().required(),
    u_idx: Joi.number().integer().positive().required()
  });

  /**
   * @param {RmsDeviceUserObject} data 
   * @returns {RmsDeviceUserObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.type === 'number.base') {
          message = 'must be a number';
        } else if (detail.type === 'number.positive') {
          message = 'must be a positive integer';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsDeviceUser data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      d_idx: this.d_idx,
      u_idx: this.u_idx,
    };
  }

  /**
   * 복합 기본 키를 생성합니다.
   * @returns {string}
   */
  getPrimaryKey() {
    return `${this.d_idx}-${this.u_idx}`;
  }
}

module.exports = {
  /**
   * @type {RmsDeviceUserObject}
   */
  RmsDeviceUserObject: null,
  RmsDeviceUser: RmsDeviceUser,
};