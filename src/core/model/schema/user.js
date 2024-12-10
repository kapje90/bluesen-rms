const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsUserObject
 * @property {number} [idx]
 * @property {string} name
 * @property {string} organization
 * @property {number} r_idx
 * @property {string} email
 * @property {string} phone
 * @property {boolean} is_deleted
 * @property {Date} [created_dt]
 * @property {Date} [updated_dt]
 */

class RmsUser extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number=} */
    this.idx = validatedData.idx;

    /** @type {string} */
    this.name = validatedData.name;

    /** @type {string} */
    this.organization = validatedData.organization;

    /** @type {number} */
    this.r_idx = validatedData.r_idx;

    /** @type {string} */
    this.email = validatedData.email;

    /** @type {string} */
    this.phone = validatedData.phone;

    /** @type {boolean} */
    this.is_deleted = validatedData.is_deleted;

    /** @type {Date=} */
    this.created_dt = validatedData.created_dt;

    /** @type {Date=} */
    this.updated_dt = validatedData.updated_dt;
  }

  static schema = Joi.object({
    idx: Joi.number().integer().positive().optional(),
    name: Joi.string().min(1).max(50).required(),
    organization: Joi.string().max(100).required(),
    r_idx: Joi.number().integer().positive().required(),
    email: Joi.string().max(255).pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).required().messages({
      'string.pattern.base': 'must be a valid email address'
    }),
    phone: Joi.string().max(13).pattern(/^01[0-9]-\d{4}-\d{4}$/).required().messages({
      'string.pattern.base': 'must be a valid phone number'
    }),
    is_deleted: Joi.boolean().required(),
    created_dt: Joi.date().optional(),
    updated_dt: Joi.date().optional()
  });

  /**
   * @param {RmsUserObject} data 
   * @returns {RmsUserObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.type === 'date.base') {
          message = 'must be a valid date';
        } else if (detail.type === 'boolean.base') {
          message = 'must be a boolean';
        } else if (detail.type === 'number.positive') {
          message = 'must be a positive integer';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsUser data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      idx: this.idx,
      name: this.name,
      organization: this.organization,
      r_idx: this.r_idx,
      email: this.email,
      phone: this.phone,
      is_deleted: this.is_deleted,
      created_dt: this.created_dt,
      updated_dt: this.updated_dt,
    };
  }
}

module.exports = {
  /**
   * @type {RmsUserObject}
   */
  RmsUserObject: null,
  RmsUser: RmsUser,
};