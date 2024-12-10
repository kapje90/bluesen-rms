const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsAlarmLevelObject
 * @property {number} level
 * @property {number} ai_type
 * @property {string} color
 * @property {string} sound
 */

class RmsAlarmLevel extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.level = validatedData.level;

    /** @type {number} */
    this.ai_type = validatedData.ai_type;

    /** @type {string} */
    this.color = validatedData.color;

    /** @type {string} */
    this.sound = validatedData.sound;
  }

  static schema = Joi.object({
    level: Joi.number().integer().positive().required()
      .description('알람 레벨'),
    ai_type: Joi.number().integer().positive().required()
      .description('알람 항목 타입 참조 ID'),
    color: Joi.string().min(7).max(7).required()
      .description('색상'),
    sound: Joi.string()
      .description('소리'),
  });

  /**
   * @param {RmsAlarmLevelObject} data 
   * @returns {RmsAlarmLevelObject}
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
      throw new TypeError(`Invalid RmsAlarmLevel data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      level: this.level,
      ai_type: this.ai_type,
    };
  }
}

module.exports = {
  /**
   * @type {RmsAlarmLevelObject}
   */
  RmsAlarmLevelObject: null,
  RmsAlarmLevel: RmsAlarmLevel,
};