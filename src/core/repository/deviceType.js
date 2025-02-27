const BaseRepository = require('../model/base/repository');
const { RmsDeviceType, RmsDeviceTypeObject } = require('../model/schema/deviceType');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/deviceType").RmsDeviceType>}
 */
class RmsDeviceTypeRepository extends BaseRepository {
  /**
   * @type {Array<{idx: number, name: string, description: string}>}
   */
  static list = [];
  /**
   * @type {Object<string, number>}
   */
  static nameToIdx = {};

  constructor(conn) {
    super(conn, RmsDeviceType);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT * FROM rms_device_type`
      );
      return rows;
    });
    rows.forEach(value => {
      RmsDeviceTypeRepository.list.push(value);
      RmsDeviceTypeRepository.nameToIdx[value.name] = value.idx;
    });
  }
}

module.exports = RmsDeviceTypeRepository;