const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsUserSettingObject
 * @property {string} u_idx 
 * @property {string} key
 * @property {string} json
 */

class RmsUserSetting extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {string} */
    this.u_idx = validatedData.u_idx;

    /** @type {string} */
    this.key = validatedData.key;

    /** @type {string} */
    this.json = validatedData.json;
  }

  static schema = Joi.object({
    u_idx: Joi.number().positive().required(),
    key: Joi.string().max(50).required(),
    json: Joi.string().max(255).default('""').required()
  });

  /**
   * @param {RmsUserSettingObject} data 
   * @returns {RmsUserSettingObject}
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
      ss_id: this.u_idx,
      key: this.key,
      json: this.json
    };
  }
}

module.exports = {
  /**
   * @type {RmsUserSettingObject}
   */
  RmsUserSettingObject: null,
  RmsUserSetting,
};