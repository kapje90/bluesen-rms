const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} TableLastModifiedObject
 * @property {string} table_name 테이블명
 * @property {Date|null} last_modified 마지막 수정 시간
 */

class TableLastModified extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    this.table_name = validatedData.table_name;
    this.last_modified = validatedData.last_modified;
  }

  static schema = Joi.object({
    table_name: Joi.string().max(64).required(),
    last_modified: Joi.date().allow(null),
  });

  /**
   * @param {TableLastModifiedObject} data 
   * @returns {TableLastModifiedObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.type === 'string.base') {
          message = 'must be a string';
        } else if (detail.type === 'date.base') {
          message = 'must be a valid date';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid TableLastModified data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      table_name: this.table_name,
      last_modified: this.last_modified,
    };
  }
}

module.exports = {
  /**
   * @type {TableLastModifiedObject}
   */
  TableLastModifiedObject: null,
  TableLastModified: TableLastModified,
};