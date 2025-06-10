const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsAlarmItemsObject
 * @property {string} name
 * @property {number} type
 * @property {number} ad_type
 * @property {string} description
 */

class RmsAlarmItems extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {string} */
    this.name = validatedData.name;

    /** @type {number} */
    this.d_type = validatedData.d_type;

    /** @type {number} */
    this.type = validatedData.type;

    /** @type {number} */
    this.ad_type = validatedData.ad_type;

    /** @type {number} */
    this.order = validatedData.order;

    /** @type {string} */
    this.description = validatedData.description;
  }

  static schema = Joi.object({
    name: Joi.string().max(50).required(),
    type: Joi.number().integer().positive().required(),
    d_type: Joi.number().integer().positive().required(),
    ad_type: Joi.number().integer().positive().required(),
    order: Joi.number().integer().positive().required(),
    description: Joi.string().max(50).required()
  });

  /**
   * @param {RmsAlarmItemsObject} data 
   * @returns {RmsAlarmItemsObject}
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
      throw new TypeError(`Invalid RmsAlarmItems data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      name: this.name,
      type: this.type,
      d_type: this.d_type,
      ad_type: this.ad_type,
      order: this.order,
      description: this.description,
    };
  }
}

module.exports = {
  /**
   * @type {RmsAlarmItemsObject}
   */
  RmsAlarmItemsObject: null,
  RmsAlarmItems: RmsAlarmItems,
};