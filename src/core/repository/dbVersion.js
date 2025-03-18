const BaseRepository = require('../model/base/repository');
const Joi = require('joi');

class RmsDbVersionRepository extends BaseRepository {
  static version = null;

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const [rows] = await conn.execute(
        `SELECT * FROM db_version ORDER BY dt desc LIMIT 1`
      );
      return rows;
    });
    if (rows && rows[0] && rows[0].version) {
      RmsDbVersionRepository.version = rows[0].version;
    }
  }
}

module.exports = RmsDbVersionRepository;