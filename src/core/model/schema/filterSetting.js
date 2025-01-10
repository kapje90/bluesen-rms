const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');
const { RmsSession } = require('./session');

/**
 * @typedef {Object} RmsFilterSettingObject
 * @property {string} ss_id 
 * @property {string} key
 * @property {string} json
 */

class RmsFilterSetting extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {string} */
    this.ss_id = validatedData.ss_id;

    /** @type {string} */
    this.key = validatedData.key;

    /** @type {string} */
    this.json = validatedData.json;
  }

  static schema = Joi.object({
    ss_id: Joi.string().pattern(RmsSession.uuidPattern).required().messages({
      'string.pattern.base': 'must be a valid UUID'
    }),
    key: Joi.string().max(50).required(),
    json: Joi.string().max(255).default('').required()
  });

  /**
   * @param {RmsFilterSettingObject} data 
   * @returns {RmsFilterSettingObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        return `${detail.path[0]}: ${detail.message}`;
      });
      throw new TypeError(`Invalid RmsAlarmFilterSetting data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      ss_id: this.ss_id,
      key: this.key,
      json: this.json
    };
  }
}

module.exports = {
  /**
   * @type {RmsFilterSettingObject}
   */
  RmsFilterSettingObject: null,
  RmsFilterSetting,
};