const BaseRepository = require('../model/base/repository');
const { RmsAlarmHistory, RmsAlarmHistoryObject } = require('../model/schema/alarmHistory');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/alarmHistory").RmsAlarmHistory>}
 */
class RmsAlarmHistoryRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsAlarmHistory);
  }

  /**
   * 
   * @param {RmsAlarmHistoryObject} data 
   */
  creaetAlarm(data) {
    const {
      // 필수 파라미터
      device_srn,
      device_type,
      alarm_origin,
      alarm_item,
      alarm_type,
      alarm_level,
      alarm_state,
      occ_time,
      created_dt = new Date(),
      // 옵션 파라미터
      alarm_value = null,
      free_time = null,
      free_string = '',
      duration_time = null,
      recog = null,
      occ_string = '',
      is_alarm = true,
      extra_info = "",
    } = data;

    const query = `
      INSERT INTO rms_alarm_history (
        device_srn,
        device_type,
        alarm_origin,
        alarm_item,
        alarm_type,
        alarm_level,
        alarm_state,
        occ_time,
        created_dt,
        alarm_value,
        free_time,
        free_string,
        duration_time,
        recog,
        occ_string,
        is_alarm,
        extra_info
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      ) ON DUPLICATE KEY UPDATE
        device_type = VALUES(device_type),
        alarm_origin = VALUES(alarm_origin),
        alarm_type = VALUES(alarm_type),
        alarm_level = VALUES(alarm_level),
        alarm_state = VALUES(alarm_state),
        alarm_value = VALUES(alarm_value),
        free_time = VALUES(free_time),
        free_string = VALUES(free_string),
        duration_time = VALUES(duration_time),
        recog = VALUES(recog),
        occ_string = VALUES(occ_string),
        is_alarm = VALUES(is_alarm),
        extra_info = VALUES(extra_info)
    `;

    return this.executeUpdate(query, [
      device_srn,
      device_type,
      alarm_origin,
      alarm_item,
      alarm_type,
      alarm_level,
      alarm_state,
      occ_time,
      created_dt,
      alarm_value,
      free_time,
      free_string,
      duration_time,
      recog,
      occ_string,
      is_alarm,
      JSON.stringify(extra_info)
    ]);
  }

  processRecog(device_srn, created_dt, email) {
    const query = `
      UPDATE rms_alarm_history 
        SET recog = ?
      WHERE device_srn = ? 
        AND created_dt = ?
    `;

    return this.executeUpdate(query, [email, device_srn, created_dt]);
  }

  /**
   * 알람 이력 검색
   * @param {Object} params 검색 조건
   * @param {string|string[]} [params.device_srn] 장치 일련번호
   * @param {string} [params.device_type] 장치 타입
   * @param {string} [params.alarm_origin] 경보원
   * @param {number} [params.alarm_type] 경보 종류
   * @param {number} [params.alarm_level] 경보 레벨
   * @param {number|Array<number>} [params.alarm_state] 경보 상태
   * @param {boolean} [params.hasRecog] 인식 여부
   * @param {boolean} [params.ignoreEvent] Event origin 제외 여부
   * @param {string} [params.address] 장치 주소
   * @param {string} [params.occ_string] 경보 메시지
   * @param {Date} [params.startOccTime] 시작 시간
   * @param {Date} [params.endOccTime] 종료 시간
   * @param {Date} [params.startCreatedTime] 시작 시간
   * @param {Date} [params.endCreatedTime] 종료 시간
   * @param {number} [params.offset] 시작 위치
   * @param {number} [params.limit] 제한 수
   * @param {Array<{column: string, direction: 'asc'|'desc'}>} [params.sort] - 정렬 조건
   * @returns {Promise<Array<import('../model/schema/alarmHistory').RmsAlarmHistoryObject>>}
   */
  async search(params) {
    const conditions = ['1=1'];
    const values = [];

    if (params.device_srn) {
      if (Array.isArray(params.device_srn)) {
        if (params.device_srn.length > 0) {
          conditions.push(` AND device_srn IN (${params.device_srn.map(() => '?').join(',')})`);
          values.push(...params.device_srn);
        }
      } else {
        conditions.push(' AND device_srn = ?');
        values.push(params.device_srn);
      }
    }

    if (params.device_type) {
      conditions.push(' AND device_type = ?');
      values.push(params.device_type);
    }

    if (params.alarm_origin) {
      conditions.push(' AND alarm_origin = ?');
      values.push(params.alarm_origin);
    }

    if (params.alarm_type !== undefined) {
      conditions.push(' AND alarm_type = ?');
      values.push(params.alarm_type);
    }

    if (params.alarm_level !== undefined) {
      conditions.push(' AND alarm_level = ?');
      values.push(params.alarm_level);
    }

    let alarmConditions = [];
    let recogCondition = '';
    if (params.alarm_state !== undefined) {
      if (Array.isArray(params.alarm_state) && params.alarm_state.length) {
        alarmConditions.push(`alarm_state IN (${params.alarm_state.map(() => '?').join(', ')})`);
        params.alarm_state.forEach(state => values.push(state));
      } else if (!Array.isArray(params.alarm_state)) {
        alarmConditions.push('alarm_state = ?');
        values.push(params.alarm_state);
      }
    }

    if (params.hasRecog === true) {
      recogCondition = 'recog IS NOT NULL';
    }
    else if (params.hasRecog === false) {
      recogCondition = 'recog IS NULL';
    }

    if (alarmConditions.length && recogCondition) {
      // 알람 상태와 인식 상태가 모두 있는 경우
      const op = params.hasRecog === true ? 'OR' : 'AND';
      conditions.push(` AND (${alarmConditions.join(' OR ')} ${op} ${recogCondition})`);
    } else if (alarmConditions.length) {
      // 알람 상태만 있는 경우
      conditions.push(` AND (${alarmConditions.join(' OR ')})`);
    } else if (recogCondition) {
      // 인식 상태만 있는 경우
      conditions.push(` AND ${recogCondition}`);
    }

    if (params.ignoreEvent) {
      conditions.push(' AND alarm_origin != ?');
      values.push('Event');
    }

    if (params.address) {
      conditions.push(' AND d.address LIKE ?');
      values.push(`%${params.address.replace(/%/g, '\\%')}%`);
    }

    if (params.occ_string) {
      conditions.push(' AND occ_string LIKE ?');
      values.push(`%${params.occ_string.replace(/%/g, '\\%')}%`);
    }

    if (params.startOccTime) {
      conditions.push(' AND occ_time >= ?');
      values.push(params.startOccTime);
    }

    if (params.endOccTime) {
      conditions.push(' AND occ_time <= ?');
      values.push(params.endOccTime);
    }

    if (params.startCreatedTime) {
      conditions.push(' AND ah.created_dt >= ?');
      values.push(params.startCreatedTime);
    }

    if (params.endCreatedTime) {
      conditions.push(' AND ah.created_dt <= ?');
      values.push(params.endCreatedTime);
    }

    const countQuery = `SELECT COUNT(*) as total FROM rms_alarm_history ah 
      USE INDEX (idx_alarm_search)
      JOIN rms_device d ON ah.device_srn = d.srn
      WHERE ${conditions.join('')}`;
    const countValues = [...values];

    let orderClause = ' ORDER BY ah.created_dt DESC'; // 기본 정렬
    if (params.sort && params.sort.length > 0) {
      const { error } = Joi.array().items(Joi.object({
        column: Joi.string().valid(
          'device_srn', 'device_type', 'alarm_origin', 'alarm_item',
          'alarm_type', 'alarm_level', 'alarm_value', 'alarm_state',
          'occ_time', 'occ_string', 'free_time', 'free_string',
          'duration_time', 'recog', 'is_alarm', 'ah.created_dt',
          'extra_info', 'd.address'
        ).required(),
        direction: Joi.string().valid('asc', 'desc').required()
      })).validate(params.sort);

      if (!error) {
        const orderClauses = params.sort.map(({ column, direction }) =>
          `${column} ${direction.toUpperCase()}`
        );
        orderClause = ` ORDER BY ${orderClauses.join(', ')}`;
      }
    }
    conditions.push(orderClause);

    if (params.limit) {
      conditions.push(' LIMIT ?');
      values.push(params.limit);
    }

    if (params.offset) {
      conditions.push(' OFFSET ?');
      values.push(params.offset);
    }

    const query = `SELECT ah.* FROM rms_alarm_history ah JOIN rms_device d ON ah.device_srn = d.srn WHERE ${conditions.join('')}`;

    const [rows, [countResult]] = await Promise.all([
      this._getConn().execute(query, values),
      this._getConn().execute(countQuery, countValues)
    ]);

    return {
      data: rows[0],
      totalPages: countResult[0].total
    };
  }

  /**
   * 
   * 경보 이력을 검색하는 함수
   * @param {{
   *  uIdx: number,
   *  levels: Array<number>|[]
   *  items: Array<string>|[]
   *  deviceTypes: Array<number>|[]
   *  address: string|undefined
   *  startDate: Date|undefined
   *  endDate: Date|undefined
   *  page: number|1
   *  pageSize: number|10
   *  sort: Array<{
   *    column: 'occ_time'|'duration_time'|'alarm_level'|'device_type'|'city',
   *    direction: 'asc'|'desc'
   * }>|[{ column: 'occ_time', direction: 'desc' }]
   * }} options - 검색 옵션
   * @returns {Promise<{total: number, rows: Array<import('../model/schema/alarmHistory').RmsAlarmHistoryObject>}>}
   */
  async findAlarms(options) {
    const {
      uIdx,
      levels = [],
      items = [],
      deviceTypes = [],
      address,
      startDate,
      endDate,
      page = 1,
      pageSize = 10,
      sort = [{ column: 'occ_time', direction: 'desc' }]
    } = options;

    if (isNaN(uIdx)) return { page, pageSize, total: 0, rows: [], totalPages: 1 };

    const whereConditions = ['du.u_idx = ?', 'ah.is_alarm = 1'];
    const params = [uIdx];

    if(!levels.length || !items.length) return { page, pageSize, total: 0, rows: [], totalPages: 1 };

    if (levels.length) {
      whereConditions.push(`ah.alarm_level IN (${levels.map(_ => '?').join(', ')})`);
      params.push(...levels);
    }

    if (items.length) {
      whereConditions.push(`ah.alarm_item IN (${items.map(_ => '?').join(', ')})`);
      params.push(...items);
    }

    if (deviceTypes.length) {
      whereConditions.push(`d.type IN (${deviceTypes.map(_ => '?').join(', ')})`);
      params.push(...deviceTypes);
    }

    if (address) {
      whereConditions.push('d.address = ?');
      params.push(address);
    }

    if (startDate) {
      whereConditions.push('ah.occ_time >= ?');
      params.push(startDate);
    }

    if (endDate) {
      whereConditions.push('ah.occ_time <= ?');
      params.push(endDate);
    }

    const countQuery = `
      SELECT 
        COUNT(*) as total
      FROM 
        rms_alarm_history ah
        INNER JOIN rms_device d ON d.srn = ah.device_srn
        INNER JOIN rms_device_user du ON du.d_idx = d.idx
      WHERE ${whereConditions.join(' AND ')}`;

    const sortClause = sort
      .map(({ column, direction }) => {
        const fieldMap = {
          address: 'd.address',
          device_type: 'ah.device_type',
          duration_time: 'ah.duration_time',
          alarm_level: 'ah.alarm_level',
          occ_time: 'ah.occ_time'
        };
        return `${fieldMap[column]} ${direction}`;
      })
      .join(', ');

    let pageClause = '';
    if (page !== undefined || pageSize !== undefined) {
      pageClause = `LIMIT ? OFFSET ?`;

      const offset = (page - 1) * pageSize;
      params.push(pageSize, offset);
    }

    const dataQuery = `
      SELECT 
        ah.*
      FROM 
        rms_alarm_history ah
        INNER JOIN rms_device d ON d.srn = ah.device_srn
        INNER JOIN rms_device_user du ON du.d_idx = d.idx
      WHERE ${whereConditions.join(' AND ')}
      ORDER BY ${sortClause}
      ${pageClause}`;

    const [[countResult], [rows]] = await Promise.all([
      this._getConn().execute(countQuery, params.slice(0, -2)),
      this._getConn().execute(dataQuery, params)
    ]);

    return {
      page, pageSize,
      total: countResult[0].total,
      totalPages: Math.floor(countResult[0].total / pageSize) + 1,
      rows
    };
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

  async getLastOccTime() {
    const [rows] = await this._getConn()
      .execute(`SELECT MAX(occ_time) AS max_occ_time FROM rms_alarm_history`);

    return rows[0]?.max_occ_time ?? new Date(0);
  }

  async getLastCreatedTime() {
    const [rows] = await this._getConn()
      .execute(`SELECT MAX(created_dt) AS max_created_dt FROM rms_alarm_history`);

    return rows[0]?.max_created_dt ?? new Date(0);
  }
}

module.exports = RmsAlarmHistoryRepository;