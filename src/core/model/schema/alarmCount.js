const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsAlarmCountObject
 * @property {number} u_idx - 사용자 인덱스
 * @property {number} d_idx - 장치 인덱스
 * @property {Date} dt - 경보 발생 일시
 * @property {string} rn - 원본 onem2m 경보 리소스명
 */

class RmsAlarmCount extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.u_idx = validatedData.u_idx;

    /** @type {number} */
    this.d_idx = validatedData.d_idx;

    /** @type {Date} */
    this.dt = validatedData.dt;

    /** @type {string} */
    this.rn = validatedData.rn;
  }

  static schema = Joi.object({
    u_idx: Joi.number().integer().positive().required()
      .description('사용자 인덱스'),
    d_idx: Joi.number().integer().positive().required()
      .description('장치 인덱스'),
    dt: Joi.date().required()
      .description('경보 발생 일시'),
    rn: Joi.string().max(50).required()
      .description('원본 onem2m 경보 리소스명')
  });

  /**
   * @param {RmsAlarmCountObject} data 
   * @returns {RmsAlarmCountObject}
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
        } else if (detail.type === 'date.base') {
          message = 'must be a valid date';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsAlarmCount data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      u_idx: this.u_idx,
      d_idx: this.d_idx,
      dt: this.dt,
      rn: this.rn,
    };
  }
}

module.exports = {
  /**
   * @type {RmsAlarmCountObject}
   */
  RmsAlarmCountObject: null,
  RmsAlarmCount: RmsAlarmCount,
};