const BaseRepository = require('../model/base/repository');
const { RmsPermissionsGroup, RmsPermissionsGroupObject } = require('../model/schema/permissionsGroup');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/permissionsGroup").RmsPermissionsGroup>}
 */
class RmsPermissionsGroupRepository extends BaseRepository {
  /** @type {Map<number, {
   *   idx: number,
   *   name: string,
   *   description: string,
   *   permissions: Array<{
   *     idx: number,
   *     name: string,
   *     description: string
   *   }>
   * }>} */
  static permissionsByGroup = new Map();
  
  constructor(conn) {
    super(conn, RmsPermissionsGroup);
  }

  /**
   * 권한 그룹 데이터 초기화 및 캐싱
   * @returns {Promise<void>}
   */
  static async init() {
    try {
      const repository = new RmsPermissionsGroupRepository(global.connectionPool);
      
      const query = `
        SELECT 
          g.idx AS group_idx,
          g.name AS group_name,
          g.description AS group_description,
          p.idx AS permission_idx,
          p.name AS permission_name,
          p.description AS permission_description
        FROM rms_group g
        LEFT JOIN rms_permissions_group pg ON g.idx = pg.g_idx
        LEFT JOIN rms_permissions p ON pg.p_idx = p.idx
        ORDER BY g.name ASC, p.name ASC;
      `;

      const [rows] = await repository._getConn().execute(query);
      const groupMap = new Map();

      // 그룹별로 데이터 구조화
      rows.forEach(row => {
        if (!groupMap.has(row.group_idx)) {
          groupMap.set(row.group_idx, {
            idx: row.group_idx,
            name: row.group_name,
            description: row.group_description,
            permissions: []
          });
        }

        if (row.permission_idx) {
          const group = groupMap.get(row.group_idx);
          group.permissions.push({
            idx: row.permission_idx,
            name: row.permission_name,
            description: row.permission_description
          });
        }
      });

      this.permissionsByGroup = groupMap;
      console.log(`Permissions cache initialized with ${this.permissionsByGroup.size} groups`);
    } catch (error) {
      console.error('Failed to initialize permissions cache:', error);
      throw error;
    }
  }
}

module.exports = RmsPermissionsGroupRepository;