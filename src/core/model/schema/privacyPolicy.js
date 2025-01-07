const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsPrivacyPolicyObject
 * @property {string} version - YYYY-MM-DD 형식의 날짜
 * @property {string} html
 */

class RmsPrivacyPolicy extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {string} */
    this.version = validatedData.version;

    /** @type {string} */
    this.html = validatedData.html;
  }

  static schema = Joi.object({
    version: Joi.date()
      .iso()
      .required()
      .messages({
        'date.base': 'version must be a valid date in YYYY-MM-DD format',
      }),
    html: Joi.string()
      .required()
      .max(16777215) // MEDIUMTEXT의 최대 길이
      .messages({
        'string.max': 'html content exceeds maximum length of MEDIUMTEXT',
      })
  });

  /**
   * @param {RmsPrivacyPolicyObject} data 
   * @returns {RmsPrivacyPolicyObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => `${detail.path[0]}: ${detail.message}`);
      throw new TypeError(`Invalid RmsPrivacyPolicy data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      version: this.version,
      html: this.html,
    };
  }
}

module.exports = {
  /**
   * @type {RmsPrivacyPolicyObject}
   */
  RmsPrivacyPolicyObject: null,
  RmsPrivacyPolicy: RmsPrivacyPolicy,
};