const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsPermissionsGroupObject
 * @property {number} g_idx
 * @property {number} p_idx
 */

class RmsPermissionsGroup extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.g_idx = validatedData.g_idx;

    /** @type {number} */
    this.p_idx = validatedData.p_idx;
  }

  static schema = Joi.object({
    g_idx: Joi.number().integer().positive().required(),
    p_idx: Joi.number().integer().positive().required()
  });

  /**
   * @param {RmsPermissionsGroupObject} data 
   * @returns {RmsPermissionsGroupObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.path[0] === 'g_idx' && detail.type === 'any.required') {
          message = 'group index is required';
        }
        if (detail.path[0] === 'p_idx' && detail.type === 'any.required') {
          message = 'permission index is required';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsPermissionsGroup data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      g_idx: this.g_idx,
      p_idx: this.p_idx
    };
  }
}

module.exports = {
  /**
   * @type {RmsPermissionsGroupObject}
   */
  RmsPermissionsGroupObject: null,
  RmsPermissionsGroup: RmsPermissionsGroup,
};