const BaseRepository = require('../model/base/repository');
const { RmsPermissionsGroup, RmsPermissionsGroupObject } = require('../model/schema/permissionsGroup');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/permissionsGroup").RmsPermissionsGroup>}
 */
class RmsPermissionsGroupRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsPermissionsGroup);
  }

  /**
   * 그룹에 권한들을 매핑
   * @param {number} gIdx 그룹 인덱스
   * @param {Array<number>} pIdxList 권한 인덱스 배열
   */
  create(gIdx, pIdxList) {
    this.validatePositiveInteger(gIdx, 'gIdx');
    this.validatePositiveIntegerArray(pIdxList, 'pIdxList');

    const params = pIdxList.flatMap(value => [gIdx, value]);
    const query = `INSERT INTO rms_permissions_group (g_idx, p_idx)
      VALUES ${Array(Math.floor(params.length / 2)).fill('(?, ?)').join(', ')}
      ON DUPLICATE KEY UPDATE g_idx = g_idx`;

    return this.executeUpdate(query, params);
  }

  /**
   * 그룹의 모든 권한 매핑 삭제
   * @param {number} gIdx 그룹 인덱스
   */
  delete(gIdx) {
    this.validatePositiveInteger(gIdx, 'gIdx');

    const query = `DELETE FROM rms_permissions_group WHERE g_idx = ?;`;
    const params = [gIdx];

    return this.executeUpdate(query, params);
  }

  /**
   * 그룹에 매핑된 모든 권한 조회
   * @param {number} gIdx 그룹 인덱스
   */
  async findAllPermissionsByGroupIdx(gIdx) {
    this.validatePositiveInteger(gIdx, 'gIdx');
    const query = `SELECT p.idx, p.name, p.description
      FROM rms_group g
        INNER JOIN rms_permissions_group pg ON g.idx = pg.g_idx
        INNER JOIN rms_permissions p ON pg.p_idx = p.idx
      WHERE g.idx = ?
      ORDER BY p.name ASC;`;

    const params = [gIdx];
    const [rows] = await this._getConn().execute(query, params);
    return rows;
  }

  /**
 * 특정 그룹의 정보와 권한 목록 조회
 * @param {number} gIdx 그룹 인덱스
 * @returns {Promise<{
 *   idx: number,
  *   name: string,
  *   description: string,
  *   permissions: Array<{
  *     idx: number,
  *     name: string,
  *     description: string
  *   }>
  * }>}
  */
  async findGroupWithPermissions(gIdx) {
    this.validatePositiveInteger(gIdx, 'gIdx');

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
     WHERE g.idx = ?
     ORDER BY p.name ASC;
   `;

    const [rows] = await this._getConn().execute(query, [gIdx]);

    if (rows.length === 0) {
      return null;
    }

    // 결과 데이터 구조화
    const result = {
      idx: rows[0].group_idx,
      name: rows[0].group_name,
      description: rows[0].group_description,
      permissions: []
    };

    rows.forEach(row => {
      if (row.permission_idx) {
        result.permissions.push({
          idx: row.permission_idx,
          name: row.permission_name,
          description: row.permission_description
        });
      }
    });

    return result;
  }

  /**
   * 권한이 매핑된 모든 그룹 조회
   * @param {number} pIdx 권한 인덱스
   */
  async findAllGroupsByPermissionIdx(pIdx) {
    this.validatePositiveInteger(pIdx, 'pIdx');
    const query = `SELECT g.idx, g.name, g.description
      FROM rms_permissions p
        INNER JOIN rms_permissions_group pg ON p.idx = pg.p_idx
        INNER JOIN rms_group g ON pg.g_idx = g.idx
      WHERE p.idx = ?
      ORDER BY g.name ASC;`;

    const params = [pIdx];
    const [rows] = await this._getConn().execute(query, params);
    return rows;
  }

  /**
 * 모든 그룹과 각 그룹에 속한 권한 정보를 조회
 * @returns {Promise<Array<{
 *   idx: number,
  *   name: string,
  *   description: string,
  *   permissions: Array<{
  *     idx: number,
  *     name: string,
  *     description: string
  *   }>
  * }>>}
  */
  async findAllGroupsWithPermissions() {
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

    const [rows] = await this._getConn().execute(query);

    // 그룹별로 데이터 구조화
    const groupMap = new Map();

    rows.forEach(row => {
      if (!groupMap.has(row.group_idx)) {
        groupMap.set(row.group_idx, {
          idx: row.group_idx,
          name: row.group_name,
          description: row.group_description,
          permissions: []
        });
      }

      // null 체크 (권한이 없는 그룹의 경우)
      if (row.permission_idx) {
        const group = groupMap.get(row.group_idx);
        group.permissions.push({
          idx: row.permission_idx,
          name: row.permission_name,
          description: row.permission_description
        });
      }
    });

    return Array.from(groupMap.values());
  }
}

module.exports = RmsPermissionsGroupRepository;