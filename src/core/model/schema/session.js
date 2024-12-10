const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsSessionObject
 * @property {string} id
 * @property {number} u_idx 
 * @property {string} [created_info]
 * @property {Date} [created_dt]
 * @property {string} current_id
 * @property {string} [updated_info]
 * @property {boolean} [activation]
 * @property {boolean} [logout]
 * @property {Date} expires_at
 * @property {Date} [updated_dt]
 */

class RmsSession extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {string} */
    this.id = validatedData.id;

    /** @type {number} */
    this.u_idx = validatedData.u_idx;

    /** @type {string=} */
    this.created_info = validatedData.created_info;

    /** @type {Date=} */
    this.created_dt = validatedData.created_dt;

    /** @type {string} */
    this.current_id = validatedData.current_id;

    /** @type {string=} */
    this.updated_info = validatedData.updated_info;

    /** @type {boolean=} */
    this.activation = validatedData.activation;

    /** @type {boolean=} */
    this.logout = validatedData.logout;

    /** @type {Date} */
    this.expires_at = validatedData.expires_at;

    /** @type {Date=} */
    this.updated_dt = validatedData.updated_dt;
  }

  static uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

  static schema = Joi.object({
    id: Joi.string().pattern(RmsSession.uuidPattern).required().messages({
      'string.pattern.base': 'must be a valid UUID'
    }),
    u_idx: Joi.number().integer().positive().required(),
    created_info: Joi.string().max(16383).optional(),
    created_dt: Joi.date().optional(),
    current_id: Joi.string().pattern(RmsSession.uuidPattern).required().messages({
      'string.pattern.base': 'must be a valid UUID'
    }),
    updated_info: Joi.string().max(16383).optional(),
    fcm_token: Joi.string().allow(null).max(255).optional(),
    fcm_activation: Joi.boolean().optional(),
    activation: Joi.boolean().optional(),
    logout: Joi.boolean().optional(),
    expires_at: Joi.date().required(),
    updated_dt: Joi.date().optional()
  });

  /**
   * @param {RmsSessionObject} data 
   * @returns {RmsSessionObject}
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
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsSession data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      id: this.id,
      u_idx: this.u_idx,
      created_info: this.created_info,
      created_dt: this.created_dt,
      current_id: this.current_id,
      updated_info: this.updated_info,
      activation: this.activation,
      logout: this.logout,
      expires_at: this.expires_at,
      updated_dt: this.updated_dt,
    };
  }
}

module.exports = {
  /**
   * @type {RmsSessionObject}
   */
  RmsSessionObject: null,
  RmsSession: RmsSession,
};