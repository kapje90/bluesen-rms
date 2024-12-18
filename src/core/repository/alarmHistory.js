const BaseRepository = require('../model/base/repository');
const { RmsAlarmHistory } = require('../model/schema/alarmHistory');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmHistory").RmsAlarmHistory>}
 */
class RmsAlarmHistoryRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsAlarmHistory);
  }

  /**
   * 알람 이력 검색
   * @param {Object} params 검색 조건
   * @param {string} [params.device_srn] 장치 일련번호
   * @param {string} [params.device_type] 장치 타입
   * @param {string} [params.alarm_origin] 경보원
   * @param {number} [params.alarm_type] 경보 종류
   * @param {number} [params.alarm_level] 경보 레벨
   * @param {number} [params.alarm_state] 경보 상태
   * @param {boolean} [params.hasRecog] 인식 여부
   * @param {string} [params.occ_string] 경보 메시지
   * @param {Date} [params.startOccTime] 시작 시간
   * @param {Date} [params.endOccTime] 종료 시간
   * @param {number} [params.limit=100] 조회 제한
   * @returns {Promise<Array<import('../model/schema/alarmHistory').RmsAlarmHistoryObject>>}
   */
  async search(params) {
    let query = 'SELECT * FROM rms_alarm_history WHERE 1=1';
    const values = [];

    if (params.device_srn) {
      query += ' AND device_srn = ?';
      values.push(params.device_srn);
    }

    if (params.device_type) {
      query += ' AND device_type = ?';
      values.push(params.device_type);
    }

    if (params.alarm_origin) {
      query += ' AND alarm_origin = ?';
      values.push(params.alarm_origin);
    }

    if (params.alarm_type !== undefined) {
      query += ' AND alarm_type = ?';
      values.push(params.alarm_type);
    }

    if (params.alarm_level !== undefined) {
      query += ' AND alarm_level = ?';
      values.push(params.alarm_level);
    }

    if (params.alarm_state !== undefined) {
      query += ' AND alarm_state = ?';
      values.push(params.alarm_state);
    }

    if (params.hasRecog === true) {
      query += ' AND recog IS NOT NULL';
    }

    if (params.occ_string) {
      query += ' AND occ_string LIKE ?';
      values.push(`%${params.occ_string.replace(/%/g, '\\%')}%`);
    }

    if (params.startOccTime) {
      query += ' AND occ_time >= ?';
      values.push(params.startOccTime);
    }

    if (params.endOccTime) {
      query += ' AND occ_time <= ?';
      values.push(params.endOccTime);
    }

    query += ' ORDER BY created_dt DESC';

    if(params.offset) {
      query += ' offset ?';
      values.push(params.offset);
    }

    if(params.limit) {
      query += ' limit ?';
      values.push(params.limit);
    }

    const [rows] = await this._getConn().execute(query, values);
    return rows;
  }

  /**
   * 특정 장치의 현재 활성화된 알람 조회
   * @param {string} device_srn 
   * @returns {Promise<Array<import('../model/schema/alarmHistory').RmsAlarmHistoryObject>>}
   */
  async getActiveAlarms(device_srn) {
    const [rows] = await this._getConn().execute(
      `SELECT * 
       FROM rms_alarm_history 
       WHERE device_srn = ? 
         AND alarm_state = 1 
         AND free_time IS NULL
       ORDER BY occ_time DESC`,
      [device_srn]
    );
    return rows;
  }
}

module.exports = RmsAlarmHistoryRepository;