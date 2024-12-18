const BaseRepository = require('../model/base/repository');
const { TableLastModified } = require('../model/schema/tableLastModified');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/tableLastModified").TableLastModified>}
 */
class TableLastModifiedRepository extends BaseRepository {
  constructor(conn) {
    super(conn, TableLastModified);
  }

  /**
   * 특정 테이블의 마지막 수정 시간 조회
   * @param {string} tableName 테이블명
   * @returns {Promise<import("../model/schema/tableLastModified").TableLastModifiedObject|null>}
   */
  async getLastModified(tableName) {
    const [rows] = await this._getConn().execute(
      'SELECT * FROM table_last_modified WHERE table_name = ?',
      [tableName]
    );
    return rows[0] || null;
  }

  /**
   * 여러 테이블의 마지막 수정 시간 조회
   * @param {string[]} tableNames 테이블명 배열
   * @returns {Promise<Array<import("../model/schema/tableLastModified").TableLastModifiedObject>>}
   */
  async getBulkLastModified(tableNames) {
    if (!tableNames.length) return [];

    const placeholders = tableNames.map(() => '?').join(',');
    const [rows] = await this._getConn().execute(
      `SELECT * FROM table_last_modified WHERE table_name IN (${placeholders})`,
      tableNames
    );
    return rows;
  }
}

module.exports = TableLastModifiedRepository;