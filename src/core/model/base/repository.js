const Joi = require('joi');
const { PoolConnection } = require('mysql2/promise');
const AbstractBaseModel = require('./schema');

/**
 * @template T
 */
class BaseRepository {
  /**
   * @type {PoolConnection}
   */
  #conn;
  /**
   * @type {T}
   */
  serialModel;

  /**
   * 
   * @param {PoolConnection} conn 
   * @param {T} [serialModel]
   */
  constructor(conn, serialModel = undefined) {
    this.uuidSchema = Joi.string().uuid();
    this.positiveIntegerSchema = Joi.number().integer().positive();
    this.positiveIntegerArraySchema = Joi.array().items(this.positiveIntegerSchema).min(1).unique();
    this.nonNegativeIntegerSchema = Joi.number().integer().min(0);
    this.requiredStringSchema = Joi.string().min(1);
    this.dateSchema = Joi.date().required();

    this.#conn = conn;
    this.serialModel = serialModel;
  }

  /**
   * 
   * @param {any} value 
   * @param {string} name 
   */
  validateUUID(value, name = undefined) {
    Joi.assert(value, this.uuidSchema, `"${name ? name : "value"}" is invalid UUID format.`);
  }

  /**
   * 
   * @param {any} value 
   * @param {string} name 
   */
  validatePositiveInteger(value, name = undefined) {
    Joi.assert(value, this.positiveIntegerSchema, `"${name ? name : "value"}" must be a positive integer.`);
  }

  /**
   * 
   * @param {any} value 
   * @param {string} name 
   */
  validatePositiveIntegerArray(value, name = undefined) {
    Joi.assert(value, this.positiveIntegerArraySchema, `"${name ? name : "value"}" must be a positive integer array`);
  }

  /**
   * 
   * @param {any} value 
   * @param {string} name 
   */
  validateNonNegativeInteger(value, name = undefined) {
    Joi.assert(value, this.nonNegativeIntegerSchema, `"${name ? name : "value"}" must be a non-negative integer.`);
  }

  validateRequiredString(value, name = undefined) {
    Joi.assert(value, this.requiredStringSchema, `"${name ? name : "value"}" must be a string longer than 1.`);
  }

  validateDate(value, name = undefined) {
    Joi.assert(value, this.dateSchema, `"${name ? name : "value"}" must be a valid ISO date string.`);
  }

  /**
   * 
   * @param {string} query 
   * @param {Array<any>} params 
   * @returns 
   */
  async executeUpdate(query, params) {
    const [result] = await this._getConn().execute(query, params);
    return result.affectedRows > 0;
  }

  /**
   * 
   * @param {string} query 
   * @param {Array<any>} params 
   * @returns {Promise<T|null>}
   */
  async findOne(query, params) {
    const [rows] = await this._getConn().execute(query, params);
    return rows[0] ? new this.serialModel(rows[0]) : null;
  }

  /**
   * 
   * @param {string} query 
   * @param {Array<any>} params 
   * @returns {Promise<Array<T>>}
   */
  async findAll(query, params) {
    const [rows] = await this._getConn().execute(query, params);
    return rows.map(row => new this.serialModel(row));
  }

  /**
   * 
   * @param {string} query 
   * @param {Array} params 
   * @param {number} page 
   * @param {number} pageSize 
   * @returns 
   */
  async findAllPaginated(query, params, page = 1, pageSize = 10) {
    const offset = (page - 1) * pageSize;
    const paginatedQuery = `${query} LIMIT ? OFFSET ?`;
    const paginatedParams = [...params, pageSize, offset];

    const [rows] = await this._getConn().execute(paginatedQuery, paginatedParams);
    const items = rows.map(row => new this.serialModel(row));

    const [countResult] = await this._getConn().execute(`SELECT COUNT(*) as total FROM (${query}) as subquery`, params);
    const totalCount = countResult[0].total;

    return {
      items,
      page,
      pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize)
    };
  }

  /**
   * 
   * @param {number} rIdx 
   */
  findAllByRIdx(rIdx) {
    this.validatePositiveInteger(rIdx, 'rIdx');
    const query = `SELECT * FROM rms_user WHERE r_idx = ?`;
    const params = [rIdx];

    return this.findAll(query, params)
  }

  _getConn = () => this.#conn;
}

module.exports = BaseRepository;