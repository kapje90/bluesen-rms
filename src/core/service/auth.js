const { PoolConnection } = require('mysql2/promise');
const { JsonWebTokenError } = require('jsonwebtoken');
const useragent = require('express-useragent');
const Joi = require('joi');
const logger = require('../../../logger');

const UserRepository = require('../repository/user');
const UserCredentialRepository = require('../repository/userCredential');
const SessionRepository = require('../repository/session');
const UserPermissionsRepository = require('../repository/userPermissions');
const RolesRepository = require('../repository/roles');
const RoleHierarchyRepository = require('../repository/roleHierarchy');

const jwt = require('../../utils/jwt');
const jwtDefine = require('../../utils/jwt/define');
const errors = require('../../utils/response/errors');
const data = require('../../utils/data');

const ERROR_CODES = {
  INVALID_CREDENTIALS: new errors.UnauthorizedError('ERR_SRV_AUTH_001', 'Invalid credentials'),
  USER_NOT_FOUND: new errors.UnauthorizedError('ERR_SRV_AUTH_002', 'User not found'),
  FAILED_TO_CREATE_SESSION: new errors.InternalServerError('ERR_SRV_AUTH_003', 'Failed to create session'),
  INVALID_SESSION: new errors.ForbiddenError('ERR_SRV_AUTH_004', 'Invalid session'),
  SESSION_HIJACKING: new errors.UnauthorizedError('ERR_SRV_AUTH_005', 'Session hijacking detected and logged out'),
  SESSION_NOT_FOUND: new errors.UnauthorizedError('ERR_SRV_AUTH_006', 'Session not found'),
  MISMATCHED_TYPE: new errors.UnauthorizedError('ERR_SRV_AUTH_007', 'Mismatched JWT Type'),
  MISMATCHED_USAGE: new errors.UnauthorizedError('ERR_SRV_AUTH_008', 'Mismatched JWT Usage'),
  INVALID_CSRF_TOKEN: new errors.UnauthorizedError('ERR_SRV_AUTH_009', 'Invalid CSRF token'),
  FRESH_TOKEN_REQUIRED: new errors.UnauthorizedError('ERR_SRV_AUTH_010', 'Fresh token required'),
  INACTIVE_SESSION: new errors.UnauthorizedError('ERR_SRV_AUTH_011', 'Inactive session'),
  REQUIRED_TOKEN: new errors.UnauthorizedError(`ERR_SRV_AUTH_012`, 'token must be required', true),
  INVALID_TOKEN: new errors.UnauthorizedError(`ERR_SRV_AUTH_013`, 'Invalid token'),
  EXPIRES_TOKEN: new errors.UnauthorizedError(`ERR_SRV_AUTH_014`, `Expired token`, true),
  FAILED_TO_GET_PERMISSIONS: new errors.InternalServerError('ERR_SRV_AUTH_015', 'Failed to get user permissions'),
  REQUIRED_PERMISSION_TOKEN: new errors.UnauthorizedError(`ERR_SRV_AUTH_016`, 'Permission token must be required', true),
  INVALID_PERMISSION_TOKEN: new errors.UnauthorizedError(`ERR_SRV_AUTH_017`, 'Invalid permission token'),
  NO_PERMISSION: new errors.ForbiddenError(`ERR_SRV_AUTH_018`, 'Request is prohibited because you do not have permission'),
  INVALID_SIMPLE_TOKEN: new errors.UnauthorizedError('ERR_SRV_AUTH_019', 'Invalid simple token'),
  INVALID_SIMPLE_CODE: new errors.UnauthorizedError('ERR_SRV_AUTH_020', 'Invalid simple token code'),
  INVALID_SIMPLE_CSRF: new errors.UnauthorizedError('ERR_SRV_AUTH_021', 'Invalid simple token csrf'),
};

class AuthService {
  #conn;
  #user;
  #userPermissions;
  #credential;
  #session;

  /**
   * @param {PoolConnection} conn 
   */
  constructor(conn) {
    this.#conn = conn;
    this.#user = new UserRepository(this.#conn);
    this.#userPermissions = new UserPermissionsRepository(this.#conn);
    this.#credential = new UserCredentialRepository(this.#conn);
    this.#session = new SessionRepository(this.#conn);
  }

  async verifyPassword(uIdx, password) {
    const dbCredential = await this.#credential.findByUIdx(uIdx);
    if (!dbCredential) {
      throw ERROR_CODES.INVALID_CREDENTIALS;
    }

    const isValid = await dbCredential.verifyPassword(password);
    if (!isValid) {
      throw ERROR_CODES.INVALID_CREDENTIALS;
    }

    return true;
  }

  /**
   * @param {string} id 
   * @param {string} password 평문 비밀번호
   * @param {useragent.Details & {ip:string}} info 요청 정보
   * @param {jwtDefine.UsageType} [usage="browser"] 사용 유형[기본값: browser]
   * @throws {errors.UnauthorizedError} 인증 실패 시 에러
   * @throws {errors.NotFoundError} 사용자를 찾을 수 없을 때 에러
   */
  async login(id, password, info, usage = "browser") {
    let dbCredential;
    if (data.isEmail(id))
      dbCredential = await this.#credential.findByEmail(id);
    else
      dbCredential = await this.#credential.findById(id);
    if (!dbCredential) {
      throw ERROR_CODES.INVALID_CREDENTIALS;
    }

    const isValid = await dbCredential.verifyPassword(password);
    if (!isValid) {
      throw ERROR_CODES.INVALID_CREDENTIALS;
    }

    const dbUser = await this.#user.findByIdx(dbCredential.u_idx);
    if (!dbUser) {
      throw ERROR_CODES.USER_NOT_FOUND;
    }

    const permissions = await this.getPermissions(dbUser.idx);

    const tokens = await jwt.createToken(
      usage,
      {
        subject: dbUser.idx.toString(),
        role: dbUser.r_idx,
        fresh: true,
        permissions: permissions,
      }
    );

    await this.createSession(tokens, info);

    return {
      user: dbUser,
      tokens: tokens
    };
  }
  /**
   * 
   * @param {number} uIdx 
   * @returns 
   */
  async getPermissions(uIdx) {
    try {
      const permissions = await this.#userPermissions.findPermissionsByUIdx(uIdx);
      return permissions || [];
    }
    catch (error) {
      logger.error(error);
      throw ERROR_CODES.FAILED_TO_GET_PERMISSIONS;
    }
  }

  /**
   * @param {Object} tokens
   * @param {string} tokens.subject
   * @param {string} tokens.founder
   * @param {Object} tokens.refresh
   * @param {string} tokens.refresh.jti
   * @param {string} tokens.refresh.token
   * @param {string|null} tokens.refresh.csrf
   * @param {Date} tokens.refresh.expiresAt
   * @param {Object} tokens.access
   * @param {string} tokens.access.jti
   * @param {string} tokens.access.token
   * @param {string|null} tokens.access.csrf
   * @param {Date} tokens.access.expiresAt
   * @param {useragent.Details & {ip:string}} info
   * @throws {errors.InternalServerError} 세션 생성 실패 시 에러
   */
  async createSession(tokens, info) {
    try {
      return await this.#session.createInactiveSession(
        {
          id: tokens.founder,
          u_idx: parseInt(tokens.subject),
          created_info: JSON.stringify(info),
          current_id: tokens.refresh.jti,
          updated_info: JSON.stringify(info),
          expires_at: tokens.refresh.expiresAt
        }
      );
    } catch (error) {
      logger.error(error);
      throw ERROR_CODES.FAILED_TO_CREATE_SESSION;
    }
  }

  /**
   * @param {jwtDefine.RefreshTokenClaims} refreshToken 
   * @param {useragent.Details & {ip:string}} info
   * @param {boolean} [fresh=false]
   * @throws {errors.UnauthorizedError} 유효하지 않은 리프레시 토큰
   * @throws {errors.ForbiddenError} 유효하지 않은 세션
   */
  async refreshToken(refreshToken, info, fresh = false) {
    const session = await this.#session.findById(refreshToken.founder);
    if (!session || session.logout) {
      throw ERROR_CODES.INVALID_SESSION;
    }

    const permissions = await this.getPermissions(refreshToken.sub);

    const newTokens = await jwt.createTokenFromRefreshToken(refreshToken, fresh, permissions);

    try {
      await this.#session.refreshToken(
        session.id,
        newTokens.refresh.jti,
        refreshToken.jti,
        JSON.stringify(info),
        newTokens.refresh.expiresAt,
      );
    }
    catch (error) {
      logger.error(error);
      throw ERROR_CODES.SESSION_HIJACKING;
    }

    return newTokens;
  }

  /**
   * @param {jwtDefine.RefreshTokenClaims} refreshToken 
   * @param {useragent.Details & {ip:string}} info
   */
  async activateSession(refreshToken, info) {
    return await this.#session.activateSession(refreshToken.founder, JSON.stringify(info));
  }

  /**
   * @param {jwtDefine.RefreshTokenClaims} refreshToken 
   * @param {useragent.Details & {ip:string}} info
   * @throws {errors.NotFoundError} 세션을 찾을 수 없을 때
   */
  async logout(refreshToken, info) {
    const session = await this.#session.findById(refreshToken.founder);
    if (!session) {
      throw ERROR_CODES.SESSION_NOT_FOUND;
    }

    return await this.#session.logout(session.id, JSON.stringify(info));
  }

  /**
   * @typedef {Object} VerifyTokenOptions
   * @property {boolean} [verifyCsrf=false]
   * @property {string} [csrfToken]
   * @property {boolean} [verifyFresh=false]
   * @property {boolean} [checkActiveSession=false]
   * @property {false|jwtDefine.TokenType} [checkType=false]
   * @property {false|jwtDefine.UsageType} [checkUsage=false] 일치해야하는 Usage
   * @property {false|(tokenUsage:jwtDefine.UsageType, checkUsage:jwtDefine.UsageType) => boolean} [customCheckUsageFunc=false] 사용자지정 Usage 확인 함수
   * @property {false|string} [checkPermissionToken=false] 권한을 확인할지 여부, 확인한다면 권한 토큰 요구
   * @property {Array<number>} [requiredPermissions=[]] 필요한 권한들
   * @property {false|string} [checkRole=false] 허용되는 역할 문자열
   * @property {boolean} [useHierarchyRole=true] 역할 감사시 계층적으로 허용
   */

  /**
   * 토큰을 검증하고 클레임을 반환하는 공통 함수
   * @param {jwtDefine.TokenType} type 
   * @param {string} token 
   * @param {VerifyTokenOptions} options
   * @returns {Promise<jwtDefine.AccessTokenClaims | jwtDefine.RefreshTokenClaims>}
   * @throws {errors.UnauthorizedError}
   */
  async verifyToken(type, token, options = {}) {
    try {
      const decoded = await jwt.verifyToken(type, token);
      const {
        verifyCsrf = false,
        csrfToken,
        verifyFresh = false,
        checkActiveSession = false,
        checkType = false,
        checkUsage = false,
        customCheckUsageFunc = false,
        checkPermissionToken = false,
        requiredPermissions = [],
        checkRole = false,
        useHierarchyRole = true,
      } = options;

      if (checkType && checkType !== decoded.type) {
        throw ERROR_CODES.MISMATCHED_TYPE;
      }

      if (
        checkUsage &&
        (
          customCheckUsageFunc ? !customCheckUsageFunc(decoded.usage, checkUsage) : checkUsage !== decoded.usage
        )
      ) {
        throw ERROR_CODES.MISMATCHED_USAGE;
      }

      if (verifyCsrf && decoded.usage === 'browser') {
        if (!this._verifyCsrfToken(decoded, csrfToken)) {
          throw ERROR_CODES.INVALID_CSRF_TOKEN;
        }
      }

      if (verifyFresh && type === 'access' && !decoded.fresh) {
        throw ERROR_CODES.FRESH_TOKEN_REQUIRED;
      }

      if (checkActiveSession) {
        const isSessionActive = await this.#session.isSessionActive(decoded.founder);
        if (!isSessionActive.hasSession)
          throw ERROR_CODES.SESSION_NOT_FOUND;
        if (!isSessionActive.sessionActive) {
          throw ERROR_CODES.INACTIVE_SESSION;
        }
      }

      if (checkPermissionToken) {
        try {
          const permissionToken = await jwt.verifyToken("permission", checkPermissionToken);
          const userPermissions = jwt.utils.decompressArray(permissionToken.permissions);
          if (
            decoded.type !== 'access' ||
            decoded.jti !== permissionToken.ajti ||
            !data.containsAll(userPermissions, requiredPermissions) ||
            (
              checkRole &&
              (
                useHierarchyRole ?
                  !RoleHierarchyRepository.parentToChild[RolesRepository.nameToIdx[checkRole]]?.has(permissionToken.role) :
                  RolesRepository.nameToIdx[checkRole] !== permissionToken.role
              )
            )
          ) {
            throw ERROR_CODES.NO_PERMISSION;
          }
        }
        catch (error) {
          if (error instanceof errors.BaseCustomError) {
            throw error;
          }
          else if (error instanceof JsonWebTokenError) {
            if (error.message === 'jwt must be provided')
              throw ERROR_CODES.REQUIRED_PERMISSION_TOKEN;
          }
          logger.error(error);
          throw ERROR_CODES.INVALID_PERMISSION_TOKEN;
        }
      }

      return decoded;
    } catch (error) {
      if (error instanceof errors.BaseCustomError) {
        throw error;
      }
      else if (error instanceof JsonWebTokenError) {
        if (error.message === 'jwt must be provided')
          throw ERROR_CODES.REQUIRED_TOKEN;
        else if (error.message === 'jwt expired')
          throw ERROR_CODES.EXPIRES_TOKEN;
      }
      logger.error(error);
      throw ERROR_CODES.INVALID_TOKEN;
    }
  }

  /**
   * Access 토큰을 검증하고 클레임을 반환
   * @param {string} accessToken 
   * @param {VerifyTokenOptions} options
   * @returns {Promise<jwtDefine.AccessTokenClaims>}
   */
  async verifyAccessToken(accessToken, options = {}) {
    options.checkType = "access";
    return await this.verifyToken('access', accessToken, options);
  }

  /**
   * Refresh 토큰을 검증하고 클레임을 반환
   * @param {string} refreshToken 
   * @param {VerifyTokenOptions} options
   * @returns {Promise<jwtDefine.RefreshTokenClaims>}
   */
  async verifyRefreshToken(refreshToken, options = {}) {
    options.checkType = "refresh";
    return await this.verifyToken('refresh', refreshToken, options);
  }

  /**
   * 
   * @param {string} token 
   * @returns 
   */
  decodedToken(token) {
    return jwt.decodedToken(token);
  }

  /**
   * CSRF 토큰을 검증
   * @param {jwtDefine.AccessTokenClaims | jwtDefine.RefreshTokenClaims} decodedToken 
   * @param {string} csrfToken 
   */
  _verifyCsrfToken(decodedToken, csrfToken) {
    return decodedToken.csrf === csrfToken;
  }

  /**
   * 사용자 역할 검증 (향후 구현을 위한 인터페이스)
   * @param {number} userRole 
   * @param {number} requiredRole 
   */
  verifyRole(userRole, requiredRole) {
    // TODO: 역할 계층 구조 및 권한 매핑에 따라 검증 로직 추가
    return userRole >= requiredRole;
  }

  findAllActivateSession(uIdx, page = 1, size = 10) {
    return this.#session.findAllActiveSessionByUIdx(uIdx, page, size);
  }

  findSessionById(id) {
    return this.#session.findSessionById(id);
  }

  /**
   * 
   * @param {number} uIdx 
   */
  async findUserInfoByUIdx(uIdx) {
    const query = `SELECT 
        u.name,
        u.organization,
        r.name AS role_name,
        u.email,
        u.phone,
        u.created_dt AS signup_date,
        u.updated_dt AS user_info_updated_date,
        -- 마지막 로그인 시간
        (SELECT created_dt 
         FROM rms_session 
         WHERE u_idx = ?
         ORDER BY created_dt DESC 
         LIMIT 1) AS last_login_time,
        (SELECT COUNT(*)
         FROM rms_session
         WHERE u_idx = ?
           AND logout = 0 
           AND expires_at > NOW()) AS available_session_count,
        (SELECT JSON_ARRAYAGG(
            JSON_OBJECT(
                'created_info', created_info,
                'created_dt', created_dt,
                'activation', CAST(activation AS UNSIGNED),
                'expires_at', expires_at,
                'updated_dt', updated_dt,
                'updated_info', updated_info,
                'has_fcm_token', CASE WHEN fcm_token IS NOT NULL THEN 1 ELSE 0 END,
                'fcm_activation', CAST(fcm_activation AS UNSIGNED)
            )
        )
        FROM rms_session
        WHERE u_idx = ?
          AND logout = 0 
          AND expires_at > NOW()) AS available_session_details
    FROM 
        rms_user u
        LEFT JOIN rms_roles r ON u.r_idx = r.idx
    WHERE 
        u.idx = ?;`;
    const params = [uIdx, uIdx, uIdx, uIdx];
    const [rows] = await this.#conn.execute(query, params);

    return rows[0];
  }

  /**
   * 얘는 권한정보도 함께 가져옴
   * @param {number} uIdx 
   */
  async findUserInfoByUIdx2(uIdx) {
    const query = `
    SELECT 
        u.name,
        u.organization,
        r.name AS role_name,
        u.email,
        u.phone,
        u.created_dt AS signup_date,
        u.updated_dt AS user_info_updated_date,
        -- 마지막 로그인 시간
        (SELECT created_dt 
         FROM rms_session 
         WHERE u_idx = ?
         ORDER BY created_dt DESC 
         LIMIT 1) AS last_login_time,
        (SELECT COUNT(*)
         FROM rms_session
         WHERE u_idx = ?
           AND logout = 0 
           AND expires_at > NOW()) AS available_session_count,
        (SELECT JSON_ARRAYAGG(
            JSON_OBJECT(
                'created_info', created_info,
                'created_dt', created_dt,
                'activation', CAST(activation AS UNSIGNED),
                'expires_at', expires_at,
                'updated_dt', updated_dt,
                'updated_info', updated_info,
                'has_fcm_token', CASE WHEN fcm_token IS NOT NULL THEN 1 ELSE 0 END,
                'fcm_activation', CAST(fcm_activation AS UNSIGNED)
            )
          )
          FROM rms_session
          WHERE u_idx = ?
            AND logout = 0 
            AND expires_at > NOW()) AS available_session_details,
        JSON_ARRAYAGG(
         JSON_OBJECT(
           'idx', p.idx,
           'name', p.name,
           'description', p.description
         )
       ) as permissions
    FROM 
        rms_user u
        LEFT JOIN rms_roles r ON u.r_idx = r.idx
        LEFT JOIN rms_user_permissions up ON u.idx = up.u_idx
      LEFT JOIN rms_role_permissions rp ON up.rp_idx = rp.idx
      LEFT JOIN rms_permissions p ON rp.p_idx = p.idx
    WHERE 
        u.idx = ?;`;
    const params = [uIdx, uIdx, uIdx, uIdx];
    const [rows] = await this.#conn.execute(query, params);

    return rows[0];
  }

  /**
   * 검색 조건과 페이지네이션으로 사용자 목록 조회
   * @param {Object} target - 검색 조건
   * @param {string} [target.name] - 이름으로 검색 (부분일치)
   * @param {string} [target.organization] - 조직으로 검색 (부분일치)
   * @param {string} [target.phone] - 전화번호로 검색 (부분일치)
   * @param {string|number} [target.role] - 사용자 역할로 검색(역할명 or idx)
   * @param {string|number} [target.ignoreRole] - 특정 사용자 역할 제외(역할명 or idx)
   * @param {string} [target.address] - 사용자와 연동된 장치의 주소로 검색
   * @param {number} page - 페이지 번호 (기본값: 1)
   * @param {number} pageSize - 페이지당 항목 수 (기본값: 10)
   * @param {Array<{column: string, direction: 'asc'|'desc'}>} [sort] - 정렬 조건
   * @returns {Promise<{
   *   items: Array<{
   *     idx: number,
   *     user_id: string,
   *     name: string,
   *     organization: string,
   *     email: string,
   *     parent_idx: number,
   *     phone: string,
   *     r_idx: number,
   *     role_name: string,
   *     created_dt: string,
   *     updated_dt: string
   *     last_login_time: string,
   *     permissions: Array<{ idx: number, name: string, description: string }>
   *   }>,
   *   page: number,
   *   pageSize: number,
   *   totalCount: number,
   *   totalPages: number
   * }>}
   */
  async findAllPaginated(target = {}, page = 1, pageSize = 10, sort = []) {
    const offset = (page - 1) * pageSize;

    const conditions = [];
    const params = [];

    if (target.name) {
      conditions.push('u.name LIKE ?');
      params.push(`%${target.name}%`);
    }

    if (target.organization) {
      let orgStr = String(target.organization).trim();
      try {
        orgStr = decodeURIComponent(orgStr);
      } catch (e) {
        // 이미 디코딩되었거나 디코딩 실패 시 원본 사용
      }

      if (orgStr) {
        if (orgStr === '_NONE_') {
          conditions.push('1 = 0');
        } else {
          const orgs = orgStr.split(',').map(o => o.trim()).filter(o => o.length > 0);

          if (orgs.length > 0) {
            // 유효성 검사 (길이 등) - 필요 시 추가
            const placeholders = orgs.map(() => '?').join(',');
            conditions.push(`u.organization IN (${placeholders})`);
            params.push(...orgs);
          }
        }
      }
    }

    if (target.phone) {
      conditions.push('u.phone LIKE ?');
      params.push(`%${target.phone}%`);
    }

    if (target.role) {
      if (typeof target.role === 'number') {
        conditions.push('u.r_idx = ?');
        params.push(target.role);
      } else {
        conditions.push('r.name LIKE ?');
        params.push(`%${target.role}%`);
      }
    }

    if (target.ignoreRole) {
      if (typeof target.ignoreRole === 'number') {
        conditions.push('u.r_idx != ?');
        params.push(target.ignoreRole);
      } else {
        conditions.push('r.name NOT LIKE ?');
        params.push(`%${target.ignoreRole}%`);
      }
    }

    // 설치 지역 검색을 위한 베이스 쿼리 구성
    let baseQuery = `
     FROM rms_user u
     JOIN rms_roles r ON u.r_idx = r.idx
     LEFT JOIN rms_user_credential uc ON u.idx = uc.u_idx
   `;

    // 주소 검색 조건이 있는 경우에만 device 관련 테이블 JOIN
    if (target.address) {
      baseQuery += `
       LEFT JOIN rms_device_user du ON u.idx = du.u_idx
       LEFT JOIN rms_device d ON du.d_idx = d.idx
     `;
      // city와 address 모두 검색
      conditions.push('(d.address LIKE ? OR d.city LIKE ?)');
      params.push(`%${target.address}%`, `%${target.address}%`);
    }

    const whereClause = conditions.length > 0
      ? `WHERE ${conditions.join(' AND ')}`
      : '';

    let orderClause = 'ORDER BY u.idx DESC'; // 기본 정렬
    if (sort.length > 0) {
      const { error } = Joi.array().items(Joi.object({
        column: Joi.string().valid('user_id', 'name', 'organization', 'email', 'phone', 'last_login_time').required(),
        direction: Joi.string().valid('asc', 'desc').required()
      })).validate(sort);

      if (!error) {
        const orderClauses = sort.map(({ column, direction }) =>
          `${column} ${direction.toUpperCase()}`
        );
        orderClause = `ORDER BY ${orderClauses.join(', ')}`;
      }
    }

    const query = `
     SELECT 
       DISTINCT u.idx,
       uc.id as user_id,
       u.name,
       u.organization,
       u.email,
       u.parent_idx,
       u.phone,
       u.r_idx,
       r.name as role_name,
       u.created_dt,
       u.updated_dt,
       COALESCE(s.last_login_dt, NULL) as last_login_time,
       (SELECT COUNT(*)
         FROM rms_session
         WHERE u_idx = u.idx
           AND logout = 0 
           AND expires_at > NOW()) AS available_session_count,
        (SELECT JSON_ARRAYAGG(
            JSON_OBJECT(
                'created_info', created_info,
                'created_dt', created_dt,
                'activation', CAST(activation AS UNSIGNED),
                'expires_at', expires_at,
                'updated_dt', updated_dt,
                'updated_info', updated_info,
                'has_fcm_token', CASE WHEN fcm_token IS NOT NULL THEN 1 ELSE 0 END,
                'fcm_activation', CAST(fcm_activation AS UNSIGNED)
            )
        )
        FROM rms_session
        WHERE u_idx = u.idx
          AND logout = 0 
          AND expires_at > NOW()) AS available_session_details,
       JSON_ARRAYAGG(
         JSON_OBJECT(
           'idx', p.idx,
           'name', p.name,
           'description', p.description
         )
       ) as permissions
     ${baseQuery}
     LEFT JOIN (
       SELECT 
         u_idx,
         MAX(created_dt) as last_login_dt
       FROM rms_session
       GROUP BY u_idx
     ) s ON u.idx = s.u_idx
     LEFT JOIN rms_user_permissions up ON u.idx = up.u_idx
     LEFT JOIN rms_role_permissions rp ON up.rp_idx = rp.idx
     LEFT JOIN rms_permissions p ON rp.p_idx = p.idx
     ${whereClause}
     GROUP BY u.idx
     ${orderClause}
     LIMIT ? OFFSET ?`;

    const countQuery = `
     SELECT COUNT(DISTINCT u.idx) as total
     ${baseQuery}
     ${whereClause}
   `;

    const [rows, [countResult]] = await Promise.all([
      this.#conn.execute(query, [...params, pageSize, offset]),
      this.#conn.execute(countQuery, params)
    ]);

    const items = rows[0].map(value => ({
      idx: value.idx,
      user_id: value.user_id,
      name: value.name,
      organization: value.organization,
      email: value.email,
      parent_idx: value.parent_idx,
      phone: value.phone,
      r_idx: value.r_idx,
      role_name: value.role_name,
      created_dt: value.created_dt,
      updated_dt: value.updated_dt,
      last_login_time: value.last_login_time,
      available_session_count: value.available_session_count,
      available_session_details: value.available_session_details,
      permissions: value.permissions ? JSON.parse(value.permissions) : []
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
   * 
   * @param {string} permissionName 
   * @param {Array<number>|undefined} [uIdxList] 
   * @returns {Promise<Array<{ idx: number, r_idx: number, has_user_management: number }>>}
   */
  async findAllByPermissionName(permissionName, uIdxList = undefined) {
    const additionalWhere = uIdxList !== undefined ?
      `AND u.idx IN (${uIdxList.map(_ => '?').join(', ')})` :
      '';
    const query = `
    SELECT 
        u.idx,
        u.r_idx,
        CASE WHEN EXISTS (
            -- 역할에 의한 권한 체크
            SELECT 1 FROM rms_role_permissions rp
            INNER JOIN rms_permissions p ON rp.p_idx = p.idx
            WHERE rp.r_idx = u.r_idx AND p.name = ?
            UNION
            -- 직접 할당된 권한 체크
            SELECT 1 FROM rms_user_permissions up
            INNER JOIN rms_role_permissions rp ON up.rp_idx = rp.idx
            INNER JOIN rms_permissions p ON rp.p_idx = p.idx
            WHERE up.u_idx = u.idx AND p.name = ?
        ) THEN true ELSE false END as has_user_management
    FROM rms_user u
    WHERE 1 = 1
    ${additionalWhere}`;

    const params = uIdxList !== undefined ?
      [permissionName, permissionName, ...uIdxList] :
      [permissionName, permissionName];
    const [rows] = await this.#conn.execute(query, params);
    return rows;
  }

  /**
   * 
   * @param {{name: string, organization: string, r_idx: number, email: string, phone: string}} userInfo 
   */
  async registUser(userInfo) {
    const result = await this.#user.createUser(userInfo);
    if (!result.success) return null;

    return await this.#user.findByIdx(result.insertId);
  }

  /**
   * 
   * @param {{name: string, organization: string, r_idx: number, email: string, phone: string, parentIdx: number}} userData 
   */
  async registSubUser(userData) {
    try {
      const { name, organization, r_idx, phone, parentIdx } = userData;

      const parentUser = await this.#user.findByIdx(parentIdx);
      if (!parentUser) {
        throw new Error(`NotFoundError Parent account not found: ${parentIdx}`);
      }

      const user = {
        name,
        organization,
        r_idx,
        email: parentUser.email,
        phone,
        parent_idx: parentIdx
      };

      const result = await this.#user.createUser(user);
      if (!result.success) return null;

      return await this.#user.findByIdx(result.insertId);
    }
    catch (error) {
      logger.error('registSubUser ERROR:', error);
      return null;
    }
  }

  /**
   * Simple Token 검증
   * @param {string} token
   * @param {string} code
   * @param {string} [csrfToken]
   * @returns {Promise<Object>}
   */
  async verifySimpleToken(token, code, csrfToken) {
    try {
      const decoded = jwt.simple.verify(token);

      if (decoded.type !== require('./token').SIMPLE_TOKEN_TYPE) {
        throw ERROR_CODES.INVALID_SIMPLE_TOKEN;
      }

      const providedCodeHash = require('crypto')
        .createHash('sha256')
        .update(code)
        .digest('hex');

      if (providedCodeHash !== decoded.code_hash) {
        throw ERROR_CODES.INVALID_SIMPLE_CODE;
      }

      if (csrfToken && csrfToken !== decoded.csrf) {
        throw ERROR_CODES.INVALID_SIMPLE_CSRF;
      }

      return decoded;
    } catch (error) {
      if (error instanceof errors.BaseCustomError) {
        throw error;
      } else if (error instanceof JsonWebTokenError) {
        if (error.message === 'jwt must be provided')
          throw ERROR_CODES.REQUIRED_TOKEN;
        else if (error.message === 'jwt expired')
          throw ERROR_CODES.EXPIRES_TOKEN;
      }
      logger.error(error);
      throw ERROR_CODES.INVALID_SIMPLE_TOKEN;
    }
  }
}

module.exports = AuthService;
module.exports.ERROR_CODES = ERROR_CODES;