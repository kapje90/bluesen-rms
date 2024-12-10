const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsAlarmTypeObject
 * @property {number} name
 * @property {number} ai_type
 * @property {string} description
 */

class RmsAlarmType extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.name = validatedData.name;

    /** @type {number} */
    this.ai_type = validatedData.ai_type;

    /** @type {number} */
    this.ai_type = validatedData.ad_type;

    /** @type {string} */
    this.description = validatedData.description;
  }

  static schema = Joi.object({
    name: Joi.number().integer().positive().required()
      .description('알람 종류 ID'),
    ai_type: Joi.number().integer().positive().default(1).required()
      .description('알람 항목 타입 참조 ID'),
    ad_type: Joi.number().integer().positive().default(1).required()
      .description('알람 데이터 타입 참조 ID'),
    description: Joi.string().max(50).required()
      .description('알람 종류 설명')
  });

  /**
   * @param {RmsAlarmTypeObject} data 
   * @returns {RmsAlarmTypeObject}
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
      throw new TypeError(`Invalid RmsAlarmType data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      name: this.name,
      ai_type: this.ai_type,
      ad_type: this.ad_type,
      description: this.description,
    };
  }
}

module.exports = {
  /**
   * @type {RmsAlarmTypeObject}
   */
  RmsAlarmTypeObject: null,
  RmsAlarmType: RmsAlarmType,
};