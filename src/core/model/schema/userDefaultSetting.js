const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsUserDefaultSettingObject
 * @property {string} key
 * @property {string} json
 */

class RmsUserDefaultSetting extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);


    /** @type {string} */
    this.key = validatedData.key;

    /** @type {string} */
    this.json = validatedData.json;

    /** @type {string} */
    this.description = validatedData.description;

    /** @type {boolean} */
    this.activation = validatedData.activation;
  }

  static schema = Joi.object({
    key: Joi.string().max(50).required(),
    json: Joi.string().default('""').required(),
    description: Joi.string().max(255).required(),
    activation: Joi.boolean().required(),
  });

  /**
   * @param {RmsUserDefaultSettingObject} data 
   * @returns {RmsUserDefaultSettingObject}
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
      key: this.key,
      json: this.json,
      description: this.description,
      activation: this.activation,
    };
  }
}

module.exports = {
  /**
   * @type {RmsUserDefaultSettingObject}
   */
  RmsUserDefaultSettingObject: null,
  RmsUserDefaultSetting: RmsUserDefaultSetting,
};