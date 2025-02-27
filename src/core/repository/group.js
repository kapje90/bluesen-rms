const BaseRepository = require('../model/base/repository');
const { RmsGroup, RmsGroupObject } = require('../model/schema/group');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/group").RmsGroup>}
 */
class RmsGroupRepository extends BaseRepository {
  /**
   * @type {Object<string, number>}
   */
  static nameToIdx = {};
  /**
   * @type {Object<number, string>}
   */
  static idxToDescription = {};

  constructor(conn) {
    super(conn, RmsGroup);
  }

  /**
   * 애플리케이션 시작 시 그룹 데이터를 메모리에 캐싱
   */
  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute('SELECT * FROM rms_group');
      return rows;
    });
    rows.map(value => {
      RmsGroupRepository.nameToIdx[value.name] = value.idx;
      RmsGroupRepository.idxToDescription[value.idx] = value.description;
    });
  }
}

module.exports = RmsGroupRepository;