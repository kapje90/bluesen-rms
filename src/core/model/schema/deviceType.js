const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsDeviceTypeObject
 * @property {number} [idx]
 * @property {string} name
 * @property {string} [description]
 */

class RmsDeviceType extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number=} */
    this.idx = validatedData.idx;

    /** @type {string} */
    this.name = validatedData.name;

    /** @type {string} */
    this.description = validatedData.description;
  }

  static schema = Joi.object({
    idx: Joi.number().integer().positive().optional(),
    name: Joi.string().max(50).required(),
    description: Joi.string().max(255).default('')
  });

  /**
   * @param {RmsDeviceTypeObject} data 
   * @returns {RmsDeviceTypeObject}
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
      throw new TypeError(`Invalid RmsDeviceType data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      idx: this.idx,
      name: this.name,
      description: this.description,
    };
  }
}

module.exports = {
  /**
   * @type {RmsDeviceTypeObject}
   */
  RmsDeviceTypeObject: null,
  RmsDeviceType: RmsDeviceType,
};