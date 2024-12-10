const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsUserPermissionsObject
 * @property {number} u_idx
 * @property {number} rp_idx
 */

class RmsUserPermissions extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.u_idx = validatedData.u_idx;

    /** @type {number} */
    this.rp_idx = validatedData.rp_idx;
  }

  static schema = Joi.object({
    u_idx: Joi.number().integer().positive().required(),
    rp_idx: Joi.number().integer().positive().required()
  });

  /**
   * @param {RmsUserPermissionsObject} data 
   * @returns {RmsUserPermissionsObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => `${detail.path[0]}: ${detail.message}`);
      throw new TypeError(`Invalid RmsUserPermissions data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      u_idx: this.u_idx,
      rp_idx: this.rp_idx,
    };
  }
}

module.exports = {
  /**
   * @type {RmsUserPermissionsObject}
   */
  RmsUserPermissionsObject: null,
  RmsUserPermissions: RmsUserPermissions,
};