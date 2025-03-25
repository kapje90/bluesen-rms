const BaseRepository = require('../model/base/repository');
const { RmsAlarmCount, RmsAlarmCountObject } = require('../model/schema/alarmCount');
const config = require('../../../config');

/**
 * @extends {BaseRepository<import("../model/schema/alarmCount").RmsAlarmCount>}
 */
class RmsAlarmCountRepository extends BaseRepository {
  /**
   * 
   * @param {import("mysql2/promise").PoolConnection} conn 
   */
  constructor(conn) {
    super(conn, RmsAlarmCount);
  }

  /**
   * 
   * @param {RmsAlarmCountObject} data 
   */
  create(data) {
    const validatedData = RmsAlarmCount.validate(data);

    const query = `INSERT INTO rms_device
      (u_idx, d_idx, dt, rn)
      VALUES (?, ?, ?, ?)`;
    const params = [
      validatedData.u_idx,
      validatedData.d_idx,
      validatedData.dt,
      validatedData.rn
    ];

    return this.executeUpdate(query, params);
  }

  /**
 * @param {string} deviceSrn 디바이스 시리얼 번호
 * @param {string} rn 원본 onem2m 경보 리소스명
 * @param {string} dt 경보 발생 일시
 * @param {string|number} alarmLevel 경보 레벨
 * @param {string} alarmItem 경보 항목
 */
  async createByDeviceSrn(deviceSrn, rn, dt, alarmLevel, alarmItem) {
    const query = `
    INSERT IGNORE INTO rms_alarm_count (u_idx, d_idx, dt, rn)
      SELECT DISTINCT du.u_idx, d.idx, ?, ?
        FROM rms_device d
        INNER JOIN rms_device_user du ON d.idx = du.d_idx
        INNER JOIN rms_user_setting us ON du.u_idx = us.u_idx
          WHERE d.srn = ?
            AND us.key = 'alarm'
            AND JSON_CONTAINS(us.json, ?)
            AND JSON_CONTAINS(us.json, ?)`;

    const params = [
      dt,
      rn,
      deviceSrn,
      JSON.stringify(String(alarmLevel)),
      JSON.stringify(alarmItem)
    ];
    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {number} uIdx 
   * @returns {Promise<number>}
   */
  async getCount(uIdx) {
    this.validateNonNegativeInteger(uIdx, 'uIdx');

    const now = new Date();
    now.setDate(now.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
    now.setHours(0, 0, 0, 0);
    const query = `SELECT COUNT(*) AS count FROM rms_alarm_count WHERE u_idx = ? AND dt > ?`;
    const [rows] = await this._getConn().execute(query, [uIdx, now]);

    return rows[0].count;
  }

  /**
   * 
   * @returns {Promise<Array<{idx: number, alarmCount: number}>>}
   */
  async getAllCount() {
    const now = new Date();
    now.setDate(now.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
    now.setHours(0, 0, 0, 0);

    const query = `SELECT u.idx, COUNT(ac.u_idx) AS alarmCount
    FROM rms_user u
    LEFT JOIN rms_alarm_count ac 
      ON u.idx = ac.u_idx
    WHERE ac.dt > ?
    GROUP BY u.idx`;
    
    const [rows] = await this._getConn().execute(query, [now]);

    return rows;
  }

  /**
 * 장치 일련번호로 연관된 사용자들의 알람 카운트를 조회합니다.
 * @param {string} deviceSrn 장치 일련번호
 * @returns {Promise<Array<{idx: number, alarmCount: number}>>}
 */
  async getAllCountByDeviceSrn(deviceSrn) {
    this.validateRequiredString(deviceSrn, 'deviceSrn');

    const now = new Date();
    now.setDate(now.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
    now.setHours(0, 0, 0, 0);

    const query = `SELECT 
      u.idx,
      COUNT(ac.u_idx) AS alarmCount
    FROM rms_device d
    INNER JOIN rms_device_user du ON d.idx = du.d_idx
    INNER JOIN rms_user u ON du.u_idx = u.idx
    LEFT JOIN rms_alarm_count ac ON u.idx = ac.u_idx
    WHERE d.srn = ? AND ac.dt > ?
    GROUP BY u.idx`;

    const [rows] = await this._getConn().execute(query, [deviceSrn, now]);
    return rows;
  }

  /**
   * 
   * @param {number} uIdx 
   * @param {Date} dt 
   */
  delete(uIdx, dt) {
    this.validateNonNegativeInteger(uIdx, 'uIdx');
    this.validateDate(dt, 'dt');

    const query = `DELETE FROM rms_alarm_count WHERE u_idx = ? AND dt < ?`;
    return this.executeUpdate(query, [uIdx, dt]);
  }
}

module.exports = RmsAlarmCountRepository;