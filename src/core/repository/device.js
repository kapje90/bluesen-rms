const logger = require('../../../logger');
const BaseRepository = require('../model/base/repository');
const { RmsDevice, RmsDeviceObject } = require('../model/schema/device');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/device").RmsDevice>}
 */
class RmsDeviceRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsDevice);
    this.srnSchema = Joi.string().min(1).max(50);
    this.citySchema = Joi.string().min(0).max(50);
    this.address = Joi.string().min(0).max(255);
    this.latSchema = Joi.number().min(-90).max(90).default(0);
    this.lngSchema = Joi.number().min(-180).max(180).default(0);
  }

  /**
   * 
   * @param {string} typeName 
   * @param {Object<string, any>} extra_json 
   */
  static validateExtraByType(typeName, extra_json) {
    if (['UCX', 'P2', 'P3'].includes(typeName.toUpperCase())) {
      if (extra_json['sensor_no'] && extra_json['protocol_version']) {
        return {
          sensor_no: parseInt(extra_json['sensor_no']),
          protocol_version: extra_json['protocol_version'],
        }
      }

      return false
    }
    else {
      if (Object.keys(extra_json) > 0)
        return false

      return {}
    }
  }

  /**
   * 
   * @param {RmsDeviceObject} deviceData 
   */
  createDevice(deviceData) {
    const validatedData = RmsDevice.validate(deviceData);
    const query = `INSERT INTO rms_device
    (srn, type, city, address, lat, lng, extra_json, install_dt)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`;
    const params = [
      validatedData.srn,
      validatedData.type,
      validatedData.city,
      validatedData.address,
      validatedData.lat,
      validatedData.lng,
      validatedData.extra_json,
      validatedData.install_dt,
    ];

    return this.executeUpdate(query, params);
  }

  /**
   * 
   * @param {Array<RmsDeviceObject>} deviceDatas 
   */
  createDevices(deviceDatas) {
    const validatedDatas = deviceDatas.map(deviceData => RmsDevice.validate(deviceData));

    const placeholders = validatedDatas.map(() => "(?, ?, ?, ?, ?, ?, ?, ?)").join(", ");

    const query = `INSERT INTO rms_device
    (srn, type, city, address, lat, lng, extra_json, install_dt)
    VALUES ${placeholders}`;

    const params = validatedDatas.flatMap(data => [
      data.srn,
      data.type,
      data.city,
      data.address,
      data.lat,
      data.lng,
      data.extra_json,
      data.install_dt
    ]);

    return this.executeUpdate(query, params);
  }

  /**
   * 디바이스 정보를 업데이트합니다.
   * @param {number} idx 업데이트할 디바이스의 인덱스
   * @param {Partial<RmsDeviceObject>} updateData 업데이트할 데이터
   */
  updateDevice(idx, updateData) {
    const validatedData = RmsDevice.validateUpdate(updateData);

    const updateFields = [];
    const params = [];

    if (validatedData.srn !== undefined) {
      updateFields.push('srn = ?');
      params.push(validatedData.srn);
    }
    if (validatedData.type !== undefined) {
      updateFields.push('type = ?');
      params.push(validatedData.type);
    }
    if (validatedData.city !== undefined) {
      updateFields.push('city = ?');
      params.push(validatedData.city);
    }
    if (validatedData.address !== undefined) {
      updateFields.push('address = ?');
      params.push(validatedData.address);
    }
    if (validatedData.lat !== undefined) {
      updateFields.push('lat = ?');
      params.push(validatedData.lat);
    }
    if (validatedData.lng !== undefined) {
      updateFields.push('lng = ?');
      params.push(validatedData.lng);
    }
    if (validatedData.extra_json !== undefined) {
      updateFields.push('extra_json = ?');
      params.push(validatedData.extra_json);
    }
    if (validatedData.install_dt !== undefined) {
      updateFields.push('install_dt = ?');
      params.push(validatedData.install_dt);
    }

    if (updateFields.length === 0) {
      return Promise.resolve(false);
    }

    params.push(idx);

    const query = `
      UPDATE rms_device 
      SET ${updateFields.join(', ')}
      WHERE idx = ?
  `;

    return this.executeUpdate(query, params);
  }

  /**
   * 디바이스 정보를 업데이트합니다.
   * @param {number} idx 업데이트할 디바이스의 인덱스
   */
  deleteDevice(idx) {
    const query = `DELETE FROM rms_device WHERE idx = ?;`;
    const params = [idx];

    return this.executeUpdate(query, params);
  }

  findByIdx(idx) {
    this.validatePositiveInteger(idx, 'idx');
    return this.findOne('SELECT * FROM rms_device WHERE idx = ?', [idx]);
  }

  /**
   * 
   * @param {string} srn 
   */
  findBySrn(srn) {
    const { error, value } = this.srnSchema.validate(srn);
    if (error) throw new TypeError('Invalid "srn" format.');

    return this.findOne('SELECT * FROM rms_device WHERE srn = ?', [value]);
  }

  /**
   * 
   * @param {string} srn 
   * @returns {Promise<string|null>}
   */
  async findTypeNameBySrn(srn) {
    const { error, value } = this.srnSchema.validate(srn);
    if (error) throw new TypeError('Invalid "srn" format.');

    const query = `SELECT t.name AS type_name
      FROM rms_device d JOIN rms_device_type t ON d.type = t.idx
      WHERE d.srn = ?`;
    const [rows] = await this._getConn().execute(query, [srn]);
    return rows[0] && rows[0].type_name || null;
  }

  /**
   * 
   * @param {string} srn 
   */
  async findWithTypeNameBySrn(srn) {
    const { error, value } = this.srnSchema.validate(srn);
    if (error) throw new TypeError('Invalid "srn" format.');

    const query = `SELECT d.*, t.name AS type_name, t.description AS type_description
      FROM rms_device d
      JOIN rms_device_type t ON d.type = t.idx
      WHERE d.srn = ?;`;

    const [rows] = await this._getConn().execute(query, [srn]);

    if (rows[0]) {
      return {
        idx: rows[0].idx,
        srn: rows[0].srn,
        type: rows[0].type,
        type_name: rows[0].type_name,
        type_description: rows[0].type_description,
        city: rows[0].city,
        address: rows[0].address,
        lat: rows[0].lat,
        lng: rows[0].lng,
        extra_json: rows[0].extra_json ? JSON.parse(rows[0].extra_json) : {},
        install_dt: rows[0].install_dt,
        created_dt: rows[0].created_dt,
        updated_dt: rows[0].updated_dt,
      };
    }
    return null;
  }

  /**
   * 
   * @returns {Promise<Array<{type: string, srn: string, city: string, type_name: string}>>}
   */
  async findAllDeviceSrn() {
    const query = `SELECT d.type AS type, d.srn AS srn, d.city, t.name AS type_name
      FROM rms_device d
      JOIN rms_device_type t ON d.type = t.idx`;
    const [rows] = await this._getConn().execute(query);
    return rows.map(value => {
      return {
        type: value.type,
        srn: value.srn,
        city: value.city,
        type_name: value.type_name
      };
    });
  }

  async findWithTypeNameBySrnAndUIdx(srn, uIdx) {
    const { error, value } = this.srnSchema.validate(srn);
    if (error) throw new TypeError('Invalid "srn" format.');
    this.validatePositiveInteger(uIdx, "uIdx");

    const query = `SELECT d.*, t.name AS type_name
      FROM rms_device d
      JOIN rms_device_type t ON d.type = t.idx
      JOIN rms_device_user du ON d.idx = du.d_idx
      WHERE d.srn = ? AND du.u_idx = ?;`;

    const [rows] = await this._getConn().execute(query, [srn, uIdx]);

    if (rows[0]) {
      // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 변경
      let type_name = rows[0].type_name;
      if (rows[0].srn && rows[0].srn.startsWith('SWF-')) {
        type_name = 'SWF';
      }

      return {
        idx: rows[0].idx,
        srn: rows[0].srn,
        type: rows[0].type,
        type_name,
        city: rows[0].city,
        address: rows[0].address,
        lat: rows[0].lat,
        lng: rows[0].lng,
        extra_json: rows[0].extra_json ? JSON.parse(rows[0].extra_json) : {},
        install_dt: rows[0].install_dt,
        created_dt: rows[0].created_dt,
        updated_dt: rows[0].updated_dt,
      };
    }
    return null;
  }

  /**
   * 
   * @param {number|string} type 장치의 타입, 정수형일 경우에는 타입 idx값, 문자열일 경우엔 장치명
   * @param {number} uIdx 
   * @returns 
   */
  async findListByTypeAndUIdx(type, uIdx) {
    this.validatePositiveInteger(uIdx, 'uIdx');

    let query;
    let params;

    if (typeof type === 'number') {
      this.validatePositiveInteger(type, 'type');
      query = `
        SELECT d.srn AS srn, d.city AS city, d.address AS address, d.lat AS lat, d.lng AS lng
        FROM rms_device_user du
        JOIN rms_device d ON du.d_idx = d.idx
        WHERE du.u_idx = ? AND d.type = ?`;
      params = [uIdx, type];
    } else if (typeof type === 'string') {
      query = `
        SELECT d.srn AS srn, d.city AS city, d.address AS address, d.lat AS lat, d.lng AS lng
        FROM rms_device_user du
        JOIN rms_device d ON du.d_idx = d.idx
        JOIN rms_device_type dt ON d.type = dt.idx
        WHERE du.u_idx = ? AND dt.name = ?`;
      params = [uIdx, type];
    } else {
      throw new Error('Invalid type parameter. Must be a number or string.');
    }

    const [rows] = await this._getConn().execute(query, params);

    return rows.map((value) => ({
      srn: value.srn,
      city: value.city,
      address: value.address,
      lat: value.lat,
      lng: value.lng,
    }));
  }

  /**
   * 
   * @param {number} uIdx 
   * @returns {Promise<Array<{
   *  type_name: string, 
   *  type_description: string, 
   *  srn: string, 
   *  city: string, 
   *  address: string, 
   *  lat: number, 
   *  lng: number
   * }>>}
   */
  async findListWithTypeNameByUIdx(uIdx, type_name = undefined) {
    this.validatePositiveInteger(uIdx, 'uIdx');

    let query = `
      SELECT 
        d.srn AS srn, 
        d.city AS city, 
        d.address AS address, 
        d.lat AS lat, 
        d.lng AS lng, 
        t.name AS type_name,
        t.description AS type_description,
        d.extra_json AS extra_json
      FROM rms_device_user du
      JOIN rms_device d ON du.d_idx = d.idx
      JOIN rms_device_type t ON d.type = t.idx
      WHERE du.u_idx = ?`;
    const params = [uIdx];

    if (type_name !== undefined) {
      // SWF 타입의 경우: SRN이 'SWF-'로 시작하는 장치도 포함
      if (type_name === 'SWF') {
        query += ` AND (t.name = ? OR d.srn LIKE ?)`
        params.push(type_name, 'SWF-%')
      } else {
        query += ` AND t.name = ?`
        params.push(type_name)
      }
    }

    const [rows] = await this._getConn().execute(query, params);

    return rows.map((value) => {
      // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 변경
      let type_name = value.type_name;
      if (value.srn && value.srn.startsWith('SWF-')) {
        type_name = 'SWF';
      }

      return {
        type_name,
        type_description: value.type_description,
        srn: value.srn,
        city: value.city,
        address: value.address,
        lat: value.lat,
        lng: value.lng,
        extra_json: value.extra_json,
      };
    });
  }

  /**
   * 
   * @param {number} uIdx 
   * @returns {Promise<Array<string>>}
   */
  async findAllDeviceSrnByUIdx(uIdx) {
    this.validatePositiveInteger(uIdx, 'uIdx');

    const query = `SELECT d.srn AS srn
      FROM rms_device_user du
      JOIN rms_device d ON du.d_idx = d.idx
      WHERE du.u_idx = ?`;
    const params = [uIdx];

    const [rows] = await this._getConn().execute(query, params);

    return rows.map((value) => value.srn);
  }

  /**
   * 사용자 ID로 디바이스 목록을 페이지네이션하여 조회
   * @param {number} uIdx - 사용자 인덱스
   * @param {number} page - 페이지 번호 (기본값: 1)
   * @param {number} pageSize - 페이지당 항목 수 (기본값: 10)
   * @returns {Promise<{
   *  items: Array<{
   *    idx: number, type_name: string, srn: string, city: string, address: string, lat: number, lng: number, created_dt: string
   *  }>, 
   *  page: number, pageSize: number, totalCount: number, totalPages: number
   * }>}
   */
  async findListWithTypeNameByUIdxPaginated(uIdx, page = 1, pageSize = 10) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    this.validatePositiveInteger(page, 'page');
    this.validatePositiveInteger(pageSize, 'pageSize');

    const offset = (page - 1) * pageSize;

    const query = `
    SELECT 
      d.idx AS idx,
      d.srn AS srn,
      d.city AS city,
      d.address AS address,
      d.lat AS lat,
      d.lng AS lng,
      d.created_dt AS created_dt,
      t.name AS type_name
    FROM rms_device_user du
    JOIN rms_device d ON du.d_idx = d.idx
    JOIN rms_device_type t ON d.type = t.idx
    WHERE du.u_idx = ?
    ORDER BY d.created_dt ASC
    LIMIT ? OFFSET ?`;

    const params = [uIdx, pageSize, offset];

    const countQuery = `
    SELECT COUNT(*) as total
    FROM rms_device_user du
    WHERE du.u_idx = ?`;

    const [rows, [countResult]] = await Promise.all([
      this._getConn().execute(query, params),
      this._getConn().execute(countQuery, [uIdx])
    ]);

    const items = rows[0].map((value) => ({
      idx: value.idx,
      type_name: value.type_name,
      srn: value.srn,
      city: value.city,
      address: value.address,
      lat: value.lat,
      lng: value.lng,
      created_dt: value.created_dt,
    }));

    const totalCount = countResult[0].total;

    return {
      items,
      page,
      pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize)
    };
  }

  /**
   * 검색 조건과 함께 모든 디바이스 목록과 연결된 사용자 정보를 페이지네이션하여 조회
   * @param {Object} searchParams - 검색 파라미터
   * @param {string} [searchParams.srn] - 디바이스 일련번호로 검색
   * @param {string} [searchParams.type] - 디바이스 타입 이름으로 검색
   * @param {number} [searchParams.uIdx] - 특정 사용자의 디바이스만 검색
   * @param {string} [searchParams.address] - 주소로 검색
   * @param {number} [page=1] - 페이지 번호
   * @param {number} [pageSize=10] - 페이지당 항목 수
   * @param {Array<{column: string, direction: 'asc'|'desc'}>} [sort] - 정렬 조건
   * @returns {Promise<{
   *  items: Array<{
   *    idx: number,
   *    type_name: string,
   *    type_description: string,
   *    srn: string,
   *    city: string,
   *    address: string,
   *    lat: number,
   *    lng: number,
   *    install_dt: string,
   *    users: Array<{
   *      idx: number,
   *      name: string,
   *      email: string
   *    }>
   *  }>,
   *  page: number,
   *  pageSize: number,
   *  totalCount: number,
   *  totalPages: number
   * }>}
   */
  async findListWithTypeNamePaginated(searchParams = {}, page = 1, pageSize = 10, sort = []) {
    this.validatePositiveInteger(page, 'page');
    this.validatePositiveInteger(pageSize, 'pageSize');

    const conditions = [];
    const params = [];

    // SRN 검색 조건
    if (searchParams.srn) {
      const { error, value } = this.srnSchema.validate(searchParams.srn);
      if (!error && value && value.trim()) {
        // 정확한 일치 검색 (선택박스에서 선택한 경우)
        conditions.push('d.srn = ?');
        params.push(value.trim());
      } else if (error) {
        logger.warn('[findListWithTypeNamePaginated] SRN 검증 실패:', {
          srn: searchParams.srn,
          error: error.message
        });
      }
    }

    // Type name 검색 조건
    if (searchParams.type) {
      let typeStr = String(searchParams.type).trim();
      try {
        typeStr = decodeURIComponent(typeStr);
      } catch (e) {
        // 이미 디코딩되었거나 디코딩 실패 시 원본 사용
      }

      if (typeStr) {
        if (typeStr === '_NONE_') {
          // 선택된 장치 타입이 없는 경우: 결과 없음
          conditions.push('1 = 0');
        } else {
          // 콤마로 분리하여 처리
          const types = typeStr.split(',').map(t => t.trim()).filter(t => t.length > 0);

          if (types.length > 0) {
            const validTypes = [];
            types.forEach(t => {
              try {
                Joi.assert(t, Joi.string().max(50));
                validTypes.push(t);
              } catch (e) {
                logger.warn('[findListWithTypeNamePaginated] Type 항목 검증 실패:', { type: t, error: e.message });
              }
            });

            if (validTypes.length > 0) {
              const placeholders = validTypes.map(() => '?').join(',');
              conditions.push(`t.name IN (${placeholders})`);
              params.push(...validTypes);
            }
          }
        }
      }
    }

    // User Index 검색 조건
    if (searchParams.uIdx) {
      this.validatePositiveInteger(searchParams.uIdx, 'uIdx');
      conditions.push('du.u_idx = ?');
      params.push(searchParams.uIdx);
    }

    // Address 검색 조건
    if (searchParams.address) {
      conditions.push('(d.city LIKE ? OR d.address LIKE ?)');
      params.push(`%${searchParams.address}%`, `%${searchParams.address}%`);
    }

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    const offset = (page - 1) * pageSize;

    let orderClause = 'ORDER BY d.created_dt ASC'; // 기본 정렬
    if (sort.length > 0) {
      const { error } = Joi.array().items(Joi.object({
        column: Joi.string().valid('srn', 'type_description', 'address', 'install_dt').required(),
        direction: Joi.string().valid('asc', 'desc').required()
      })).validate(sort);

      if (!error) {
        const orderClauses = sort.map(({ column, direction }) =>
          `${column} ${direction.toUpperCase()}`
        );
        orderClause = `ORDER BY ${orderClauses.join(', ')}`;
      }
    }

    // 기본 쿼리 구성
    const query = `
      SELECT 
        d.idx AS idx,
        d.srn AS srn,
        d.city AS city,
        d.address AS address,
        d.lat AS lat,
        d.lng AS lng,
        d.extra_json AS extra_json,
        d.install_dt AS install_dt,
        t.name AS type_name,
        t.description AS type_description,
        JSON_ARRAYAGG(
          IF(u.idx IS NOT NULL,
            JSON_OBJECT(
              'idx', u.idx,
              'name', u.name,
              'email', u.email,
              'r_idx', u.r_idx
            ),
            NULL
          )
          ORDER BY u.r_idx ASC
        ) AS users
      FROM (
        SELECT DISTINCT d.*
        FROM rms_device d
        JOIN rms_device_type t ON d.type = t.idx
        LEFT JOIN rms_device_user du ON d.idx = du.d_idx
        LEFT JOIN rms_user u ON du.u_idx = u.idx
        ${whereClause}
      ) d
      JOIN rms_device_type t ON d.type = t.idx
      LEFT JOIN rms_device_user du ON d.idx = du.d_idx
      LEFT JOIN rms_user u ON du.u_idx = u.idx
      GROUP BY d.idx, d.srn, d.city, d.address, d.lat, d.lng, d.install_dt, t.name, t.description
      ${orderClause}
      LIMIT ? OFFSET ?`;

    const countQuery = `
      SELECT COUNT(DISTINCT d.idx) as total
      FROM (
        SELECT DISTINCT d.*
        FROM rms_device d
        JOIN rms_device_type t ON d.type = t.idx
        LEFT JOIN rms_device_user du ON d.idx = du.d_idx
        LEFT JOIN rms_user u ON du.u_idx = u.idx
        ${whereClause}
      ) d`;

    const queryParams = [...params, pageSize, offset];
    const countParams = [...params];

    logger.info('[findListWithTypeNamePaginated] 검색 조건:', {
      conditions,
      params: queryParams.slice(0, -2), // pageSize, offset 제외
      whereClause
    });

    const [rows, [countResult]] = await Promise.all([
      this._getConn().execute(query, queryParams),
      this._getConn().execute(countQuery, countParams)
    ]);

    const items = rows[0].map((value) => {
      let users = [];
      try {
        users = JSON.parse(value.users).filter(user => user !== null);
        users.sort((a, b) => {
          if (a.r_idx !== b.r_idx) {
            return a.r_idx - b.r_idx;
          }
          return a.name.localeCompare(b.name);
        });
      } catch (error) {
        logger.error('Error parsing users JSON:', error);
      }

      return {
        idx: value.idx,
        type_name: value.type_name,
        type_description: value.type_description,
        srn: value.srn,
        city: value.city,
        address: value.address,
        lat: value.lat,
        lng: value.lng,
        extra_json: value.extra_json,
        install_dt: value.install_dt,
        users: users
      };
    });

    const totalCount = countResult[0].total;

    return {
      items,
      page,
      pageSize,
      totalCount,
      totalPages: Math.ceil(totalCount / pageSize)
    };
  }
}

module.exports = RmsDeviceRepository;