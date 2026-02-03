const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsDeviceObject
 * @property {number} [idx]
 * @property {string} srn
 * @property {number} type
 * @property {string} city
 * @property {string} address
 * @property {number} lat
 * @property {number} lng
 * @property {string} extra_json
 * @property {Date} install_dt
 * @property {Date} [created_dt]
 * @property {Date} [updated_dt]
 */

class RmsDevice extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    /** @type {number=} */
    this.idx = validatedData.idx;

    /** @type {string} */
    this.srn = validatedData.srn;

    /** @type {number} */
    this.type = validatedData.type;

    /** @type {string} */
    this.city = validatedData.city;

    /** @type {string} */
    this.address = validatedData.address;

    /** @type {number} */
    this.lat = validatedData.lat;

    /** @type {number} */
    this.lng = validatedData.lng;

    /** @type {string} */
    this.extra_json = validatedData.extra_json;

    /** @type {Date=} */
    this.install_dt = validatedData.install_dt;

    /** @type {Date=} */
    this.created_dt = validatedData.created_dt;

    /** @type {Date=} */
    this.updated_dt = validatedData.updated_dt;
  }

  static schema = Joi.object({
    idx: Joi.number().integer().positive().optional(),
    srn: Joi.string().max(50).required(),
    type: Joi.number().integer().positive().required(),
    city: Joi.string().max(50).default(''),
    address: Joi.string().max(255).default(''),
    lat: Joi.number().precision(8).required(),
    lng: Joi.number().precision(8).required(),
    extra_json: Joi.string().default('{}').optional(),
    install_dt: Joi.date().optional(),
    created_dt: Joi.date().optional(),
    updated_dt: Joi.date().optional()
  });

  /**
   * @param {RmsDeviceObject} data 
   * @returns {RmsDeviceObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.type === 'date.base') {
          message = 'must be a valid date';
        } else if (detail.type === 'number.base') {
          message = 'must be a number';
        } else if (detail.type === 'number.positive') {
          message = 'must be a positive integer';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsDevice data: ${errors.join(', ')}`);
    }

    return value;
  }

  /**
   * @param {Partial<RmsDeviceObject>} data 
   * @returns {Partial<RmsDeviceObject>}
   */
  static validateUpdate(data) {
    const keys = Object.keys(this.schema.describe().keys);
    const schema = this.schema.fork(keys, (item) => item.optional());
    const { error, value } = schema.validate(data, { abortEarly: false, noDefaults: true });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.type === 'date.base') {
          message = 'must be a valid date';
        } else if (detail.type === 'number.base') {
          message = 'must be a number';
        } else if (detail.type === 'number.positive') {
          message = 'must be a positive integer';
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsDevice data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      idx: this.idx,
      srn: this.srn,
      type: this.type,
      city: this.city,
      address: this.address,
      lat: this.lat,
      lng: this.lng,
      extra_json: this.extra_json,
      install_dt: this.install_dt,
      created_dt: this.created_dt,
      updated_dt: this.updated_dt,
    };
  }
}

module.exports = {
  /**
   * @type {RmsDeviceObject}
   */
  RmsDeviceObject: null,
  RmsDevice: RmsDevice,
};