const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsRolePermissionsObject
 * @property {number} idx
 * @property {number} r_idx
 * @property {number} p_idx
 */

class RmsRolePermissions extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.idx = validatedData.idx;

    /** @type {number} */
    this.r_idx = validatedData.r_idx;

    /** @type {number} */
    this.p_idx = validatedData.p_idx;
  }

  static schema = Joi.object({
    idx: Joi.number().integer().positive().required(),
    r_idx: Joi.number().integer().positive().required(),
    p_idx: Joi.number().integer().positive().required()
  });

  /**
   * @param {RmsRolePermissionsObject} data 
   * @returns {RmsRolePermissionsObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => `${detail.path[0]}: ${detail.message}`);
      throw new TypeError(`Invalid RmsRolePermissions data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      idx: this.idx,
      r_idx: this.r_idx,
      p_idx: this.p_idx,
    };
  }
}

module.exports = {
  /**
   * @type {RmsRolePermissionsObject}
   */
  RmsRolePermissionsObject: null,
  RmsRolePermissions: RmsRolePermissions,
};