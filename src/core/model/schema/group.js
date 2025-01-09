const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsGroupObject
 * @property {number} [idx]
 * @property {string} name
 * @property {string} description
 */

class RmsGroup extends AbstractBaseModel {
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
    name: Joi.string().min(1).max(50).required(),
    description: Joi.string().min(1).max(50).required()
  });

  /**
   * @param {RmsGroupObject} data 
   * @returns {RmsGroupObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.path[0] === 'name' && detail.type === 'string.empty') {
          message = 'must be a non-empty string with max length 50';
        }
        if (detail.path[0] === 'description' && detail.type === 'string.empty') {
          message = 'must be a non-empty string with max length 50';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsGroup data: ${errors.join(', ')}`);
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
   * @type {RmsGroupObject}
   */
  RmsGroupObject: null,
  RmsGroup: RmsGroup,
};