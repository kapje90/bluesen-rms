const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsRoleHierarchyObject
 * @property {number} parent_r_idx
 * @property {number} child_r_idx
 */

class RmsRoleHierarchy extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number} */
    this.parent_r_idx = validatedData.parent_r_idx;

    /** @type {number} */
    this.child_r_idx = validatedData.child_r_idx;
  }

  static schema = Joi.object({
    parent_r_idx: Joi.number().integer().min(0).required(),
    child_r_idx: Joi.number().integer().min(0).required()
  });

  /**
   * @param {RmsRoleHierarchyObject} data 
   * @returns {RmsRoleHierarchyObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => `${detail.path[0]}: ${detail.message}`);
      throw new TypeError(`Invalid RmsRoleHierarchy data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      parent_r_idx: this.parent_r_idx,
      child_r_idx: this.child_r_idx,
    };
  }
}

module.exports = {
  /**
   * @type {RmsRoleHierarchyObject}
   */
  RmsRoleHierarchyObject: null,
  RmsRoleHierarchy: RmsRoleHierarchy,
};