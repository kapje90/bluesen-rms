const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsAlarmSoundObject
 * @property {string} url
 * @property {string} name
 * @property {string} description
 * @property {string} licenseJSON
 */

class RmsAlarmSound extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.url = validatedData.url;

    /** @type {number} */
    this.name = validatedData.name;

    /** @type {string} */
    this.description = validatedData.description;

    /** @type {string} */
    this.licenseJSON = validatedData.licenseJSON;
  }

  static schema = Joi.object({
    url: Joi.string().max(255).required()
      .description('사운드 url 경로'),
    name: Joi.string().max(50).required()
      .description('사운드 이름'),
    description: Joi.string().max(50).allow('').required()
      .description('사운드 설명'),
    licenseJSON: Joi.string().default('{}')
      .description('라이센스 정보 JSON'),
  });

  /**
   * @param {RmsAlarmSoundObject} data 
   * @returns {RmsAlarmSoundObject}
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
      throw new TypeError(`Invalid RmsAlarmSound data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      url: this.url,
      name: this.name,
      description: this.description,
      licenseJSON: this.licenseJSON,
    };
  }
}

module.exports = {
  /**
   * @type {RmsAlarmSoundObject}
   */
  RmsAlarmLevelObject: null,
  RmsAlarmSound: RmsAlarmSound,
};