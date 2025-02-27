const BaseRepository = require('../model/base/repository');
const { RmsRoleHierarchy, RmsRoleHierarchyObject } = require('../model/schema/roleHierarchy');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/roleHierarchy").RmsRoleHierarchy>}
 */
class RmsRoleHierarchyRepository extends BaseRepository {
  /**
   * @type {Object<number, Set<number>>}
   */
  static parentToChild = {};
  constructor(conn) {
    super(conn, RmsRoleHierarchy);
  }

  static async init() {
    const { withConnection } = require('../../../config/db');
    const rows = await withConnection(async (conn) => {
      const query = `WITH RECURSIVE role_tree AS (
        SELECT 
          r.idx as parent_r_idx,
          r.idx as child_r_idx,
          0 as depth
        FROM rms_roles r
        
        UNION ALL
        
        SELECT 
          h.parent_r_idx,
          h.child_r_idx,
          1 as depth
        FROM rms_role_hierarchy h
        
        UNION ALL
        
        SELECT 
          rh.parent_r_idx,
          rt.child_r_idx,
          rt.depth + 1
        FROM role_tree rt
        INNER JOIN rms_role_hierarchy rh ON rt.parent_r_idx = rh.child_r_idx
        WHERE rt.depth < 10
      )
      SELECT DISTINCT 
        IFNULL(rt.child_r_idx, r.idx) as parent_r_idx,
        r.idx as child_r_idx
      FROM rms_roles r
      LEFT JOIN role_tree rt ON r.idx = rt.parent_r_idx
      ORDER BY parent_r_idx, child_r_idx;`;
      const [rows] = await conn.execute(query);

      return rows;
    });
    rows.forEach(row => {
      if (!RmsRoleHierarchyRepository.parentToChild[row.parent_r_idx]) {
        RmsRoleHierarchyRepository.parentToChild[row.parent_r_idx] = new Set();
      }
      RmsRoleHierarchyRepository.parentToChild[row.parent_r_idx].add(row.child_r_idx);
    });
  }
}

module.exports = RmsRoleHierarchyRepository;