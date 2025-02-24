const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsAlarmColorObject
 * @property {string} color
 * @property {boolean} default
 */

class RmsAlarmColor extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {string} */
    this.color = validatedData.color;

    /** @type {boolean} */
    this.default = validatedData.default;
  }

  static schema = Joi.object({
    color: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).required()
      .description('색상 코드(HEX)'),
    default: Joi.boolean().required()
      .description('시스템 기본 기본 설정값(삭제불가)'),
  });

  /**
   * @param {RmsAlarmColorObject} data 
   * @returns {RmsAlarmColorObject}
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
      throw new TypeError(`Invalid RmsAlarmColor data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      color: this.color,
      default: this.default,
    };
  }
}

module.exports = {
  /**
   * @type {RmsAlarmColorObject}
   */
  RmsAlarmLevelObject: null,
  RmsAlarmColor: RmsAlarmColor,
};