const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsRegistrationTokenObject
 * @property {Buffer} token
 * @property {number} u_idx
 * @property {string} email
 * @property {Date} expires_at
 * @property {boolean} is_used
 * @property {Date} [created_dt]
 * @property {Date} [updated_dt]
 */

class RmsRegistrationToken extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {Buffer} */
    this.token = validatedData.token;

    /** @type {number} */
    this.u_idx = validatedData.u_idx;

    /** @type {string} */
    this.email = validatedData.email;

    /** @type {Date} */
    this.expires_at = validatedData.expires_at;

    /** @type {boolean} */
    this.is_used = validatedData.is_used;

    /** @type {Date=} */
    this.created_dt = validatedData.created_dt;

    /** @type {Date=} */
    this.updated_dt = validatedData.updated_dt;
  }

  static schema = Joi.object({
    token: Joi.binary().length(16).required(),
    u_idx: Joi.number().integer().positive().required(),
    email: Joi.string().email().max(255).required(),
    expires_at: Joi.date().required(),
    is_used: Joi.boolean().required(),
    created_dt: Joi.date().optional(),
    updated_dt: Joi.date().optional()
  });

  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.type === 'binary.length') {
          message = 'must be exactly 16 bytes';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsRegistrationToken data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      token: this.token.toString('hex'),
      u_idx: this.u_idx,
      email: this.email,
      expires_at: this.expires_at,
      is_used: this.is_used,
      created_dt: this.created_dt,
      updated_dt: this.updated_dt,
    };
  }
}

module.exports = {
  RmsRegistrationTokenObject: null,
  RmsRegistrationToken: RmsRegistrationToken,
};