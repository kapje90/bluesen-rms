const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsPermissionsObject
 * @property {number} [idx]
 * @property {string} name
 * @property {string} [description]
 */

class RmsPermissions extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number=} */
    this.idx = validatedData.idx;

    /** @type {string} */
    this.name = validatedData.name;

    /** @type {string=} */
    this.description = validatedData.description;
  }

  static schema = Joi.object({
    idx: Joi.number().integer().positive().optional(),
    name: Joi.string().min(1).max(50).required(),
    description: Joi.string().max(255).optional()
  });

  /**
   * @param {RmsPermissionsObject} data 
   * @returns {RmsPermissionsObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => `${detail.path[0]}: ${detail.message}`);
      throw new TypeError(`Invalid RmsPermission data: ${errors.join(', ')}`);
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
   * @type {RmsPermissionsObject}
   */
  RmsPermissionsObject: null,
  RmsPermissions: RmsPermissions,
};