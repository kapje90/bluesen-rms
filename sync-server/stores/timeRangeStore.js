const AsyncLock = require('async-lock');
const { EventEmitter } = require('events');
const onem2m = require('../../src/utils/onem2m');
const RmsDeviceTypeRepository = require('../../src/core/repository/deviceType');
const RmsAlarmItemsRepository = require('../../src/core/repository/alarmItems');
const RmsAlarmTypeRepository = require('../../src/core/repository/alarmType');
const RmsAlarmLevelRepository = require('../../src/core/repository/alarmLevel');

class TimeRangeStore extends EventEmitter {
  constructor(config = {}) {
    super();
    this.cache = new Map();
    this.lock = new AsyncLock();
    this.pendingFetches = new Map();
    this.config = {
      maxSize: config.maxSize || 100000, // 현재 사용안되는 중
      cleanupInterval: config.cleanupInterval || 900000,
      itemTTL: config.itemTTL || 3600000,
    };
    this.pathRegex = /Mobius\/([^/]+)\/.*\/([^/]+)$/;
    this._setupCleanupInterval();
  }

  _setupCleanupInterval() {
    this.cleanupInterval = setInterval(() => {
      this._cleanup();
    }, this.config.cleanupInterval);

    // 프로세스 종료 방지
    this.cleanupInterval.unref();
  }

  _cleanup() {
    const now = Date.now();
    for (const [path, entry] of this.cache.entries()) {
      // 상태 관련 캐시는 더 짧은 TTL 적용
      const hasStatusQuery = Array.from(entry.queries).some(q => this._hasStatusFilter(q));

      if (now - entry.lastAccessed > this.config.itemTTL) {
        this.cache.delete(path);
        this.emit('cacheExpired', { path });
      }
    }
  }

  /**
   * 쿼리 객체를 정규화된 문자열로 변환
   */
  _normalizeQuery(query = {}) {
    const normalized = {
      deviceType: query.deviceType || null,
      alarmItem: query.alarmItem || null,
      alarmType: query.alarmType !== undefined ? query.alarmType : null,
      alarmLevel: query.alarmLevel !== undefined ? query.alarmLevel : null,
      alarmStatus: query.alarmStatus !== undefined ? query.alarmStatus : null,
      ignoreEvent: query.ignoreEvent ? true : false,
    };

    return JSON.stringify(normalized);
  }

  _hasStatusFilter(normalizedQuery) {
    const query = JSON.parse(normalizedQuery);
    return query.alarmStatus !== null;
  }

  /**
   * 캐시된 path가 현재 쿼리 조건과 시간 범위에 부합하는지 확인
   */
  _isPathMatchingCriteria(path, normalizedQuery, requestStart, requestEnd) {
    const match = path.match(this.pathRegex);
    if (!match) return false;

    // 시간 범위 체크
    const timeStr = match[2];

    const itemTime = new Date(timeStr).getTime();
    if (itemTime < requestStart || itemTime > requestEnd) return false;

    // 해당 path가 현재 쿼리와 매칭되는지 확인
    const entry = this.cache.get(path);
    return entry && entry.queries.has(normalizedQuery);
  }

  /**
   * 알람 검색 쿼리를 lbl 형식으로 변환
   * @param {Object} query - 검색 쿼리 객체
   * @param {string} [query.deviceType]
   * @param {string} [query.alarmItem]
   * @param {number} [query.alarmType]
   * @param {number} [query.alarmLevel]
   * @param {1|0} [query.alarmStatus]
   * @param {boolean} [query.ignoreEvent]
   * @returns {string} lbl 쿼리 문자열
   */
  _buildLabelQuery(query = {}) {
    const {
      deviceType,
      alarmItem,
      alarmType,
      alarmLevel,
      alarmStatus,
      ignoreEvent
    } = query;

    const parts = ['bluesen', 'Alarm'];

    // 장치 타입
    if (deviceType && RmsDeviceTypeRepository.nameToIdx.hasOwnProperty(deviceType)) {
      parts.push(deviceType);
    } else {
      parts.push('%');
    }

    // 경보 항목 (문자열)
    if (alarmItem && RmsAlarmItemsRepository.nameToData.hasOwnProperty(alarmItem)) {
      // 경보 타입 !== Event
      if (ignoreEvent) {
        parts.push('%\\_%');
      } else {
        parts.push(alarmItem);
      }
    } else {
      // 경보 타입 !== Event
      if (ignoreEvent) {
        parts.push('%\\_%');
      } else {
        parts.push('%');
      }
    }

    // 경보 종류 (정수)
    if (alarmType !== undefined && RmsAlarmTypeRepository.nameSet.has(alarmType)) {
      parts.push(alarmType.toString());
    } else {
      parts.push('%');
    }

    // 경보 레벨 (정수)
    if (alarmLevel !== undefined && RmsAlarmLevelRepository.levelToData.hasOwnProperty(alarmLevel)) {
      parts.push(alarmLevel.toString());
    } else {
      parts.push('%');
    }

    // 경보 상태 (0 or 1)
    if (alarmStatus !== undefined && (alarmStatus === 0 || alarmStatus === 1)) {
      parts.push(alarmStatus.toString());
    } else {
      parts.push('%');
    }

    return parts.join(':');
  }

  /**
   * API에서 데이터를 가져오는 작업을 그룹화하고 중복을 제거
   */
  _fetchDataFromApiWithDeduplication(range, query = {}) {
    const fetchKey = JSON.stringify({
      start: new Date(range.start).getTime(),
      end: new Date(range.end).getTime(),
      query: this._normalizeQuery(query)
    });

    // 이미 진행 중인 동일한 fetch가 있다면 해당 Promise를 반환
    if (this.pendingFetches.has(fetchKey)) {
      return this.pendingFetches.get(fetchKey);
    }

    // 새로운 fetch 작업 생성
    const fetchPromise = this._fetchDataFromApi(range, query).finally(() => {
      this.pendingFetches.delete(fetchKey);
    });

    this.pendingFetches.set(fetchKey, fetchPromise);
    return fetchPromise;
  }

  /**
   * 캐시 업데이트를 수행하는 함수 (락이 필요한 부분)
   */
  async _updateCacheWithLock(paths, normalizedQuery) {
    return this.lock.acquire('cache-lock', () => {
      for (const path of paths) {
        const timestamp = this._extractTimestamp(path);
        this._updateCache(path, normalizedQuery, timestamp);
      }
    });
  }

  /**
   * API에서 데이터 조회
   * @param {{start: string, end: string}} range 
   * @param {Object} query - 알람 검색 쿼리
   * @param {string} [query.deviceType]
   * @param {string} [query.alarmItem]
   * @param {number} [query.alarmType]
   * @param {number} [query.alarmLevel]
   * @param {1|0} [query.alarmStatus]
   * @param {boolean} [query.ignoreEvent]
   * @returns {Promise<string[]>}
   */
  async _fetchDataFromApi(range, query = {}) {
    // const log = `_fetchDataFromApi - ${require('uuid').v4()}`;
    // console.time(log)
    try {
      const ms = onem2m.stringfyDateTime(new Date(range.start));
      const us = onem2m.stringfyDateTime(new Date(range.end));
      const lbl = this._buildLabelQuery(query);

      const response = await onem2m.core.get('', {
        fu: 1,
        lbl,
        lim: 10000000,
        ms,
        us,
      });

      this.emit('apiFetch', { range, query, status: 'success' });
      return response['m2m:uril'] || [];
    } catch (error) {
      this.emit('apiFetch', { range, query, status: 'error', error });
      throw error;
    }
    finally {
      // console.timeEnd(log)
    }
  }

  /**
   * 데이터를 장치ID별로 그룹화하여 객체 형태로 반환
   * @param {Set} data - 원본 데이터
   * @param {Set} deviceSrnSet - 장치 ID Set
   * @returns {Object} 그룹화된 객체
   */
  _formatAsObject(data, deviceSrnSet) {
    const result = {};

    for (const item of data) {
      const match = item.match(this.pathRegex);
      if (match && (!deviceSrnSet || deviceSrnSet.has(match[1]))) {
        const [, deviceSrn, uniqueId] = match;
        if (!result[deviceSrn]) {
          result[deviceSrn] = [];
        }
        result[deviceSrn].push(uniqueId);
      }
    }

    return result;
  }

  /**
   * 데이터를 [장치ID, uniqueId] 형태의 이차원 배열로 반환
   * @param {Set} data - 원본 데이터
   * @param {Set} deviceSrnSet - 장치 ID Set
   * @returns {Array} 이차원 배열
   */
  _formatAsArray(data, deviceSrnSet) {
    const result = [];

    for (const item of data) {
      const match = item.match(this.pathRegex);
      if (match && (!deviceSrnSet || deviceSrnSet.has(match[1]))) {
        const [, deviceSrn, uniqueId] = match;
        result.push([deviceSrn, uniqueId]);
      }
    }

    // uniqueId를 기준으로 역순 정렬
    return result.sort((a, b) => b[1].localeCompare(a[1]));
  }

  /**
 * 데이터를 전체 경로 배열로 반환
 * @param {Set} data - 원본 데이터
 * @param {Set} deviceSrnSet - 장치 ID Set
 * @returns {string[]} 경로 배열
 */
  _formatAsPaths(data, deviceSrnSet) {
    // deviceSrnSet이 없는 경우 early return으로 최적화
    if (!deviceSrnSet) {
      return Array.from(data).sort((a, b) => {
        const [, , aPath] = a.match(this.pathRegex) || [];
        const [, , bPath] = b.match(this.pathRegex) || [];
        return bPath?.localeCompare(aPath) || 0;
      });
    }

    // 정규식 매칭 결과를 캐시하여 재사용
    const paths = [];
    const matchCache = new Map();

    for (const item of data) {
      // 정규식 매칭 결과 캐시
      let match = matchCache.get(item);
      if (!match) {
        match = item.match(this.pathRegex);
        if (match) {
          matchCache.set(item, match);
        }
      }

      // 필터링 조건 확인
      if (match && deviceSrnSet.has(match[1])) {
        paths.push({
          original: item,
          path: match[2]
        });
      }
    }

    // 정렬 및 최종 결과 반환
    return paths
      .sort((a, b) => b.path.localeCompare(a.path))
      .map(item => item.original);
  }

  _analyzeQueryCacheStatus(range, normalizedQuery) {
    const requestStart = new Date(range.start).getTime();
    const requestEnd = new Date(range.end).getTime();

    let coveredPaths = new Set();
    let queryEarliestTimestamp = null;
    let queryLatestTimestamp = 0;
    const hasStatusFilter = this._hasStatusFilter(normalizedQuery);
    const now = Date.now();

    // 캐시 데이터 분석
    for (const [path, entry] of this.cache.entries()) {
      if (this._isPathMatchingCriteria(path, normalizedQuery, requestStart, requestEnd)) {
        if (entry.queries.has(normalizedQuery)) {
          if (now - entry.lastAccessed > this.config.itemTTL) {
            continue;
          }

          if (!entry.isEmpty)
            coveredPaths.add(path);

          if (entry.timestamp > queryLatestTimestamp) {
            if (!entry.isEmpty || entry.isBeforeEmpty)
              queryLatestTimestamp = entry.timestamp;
          }
          // 최초 유효한 타임스탬프이거나 더 이전 타임스탬프인 경우 업데이트
          if (queryEarliestTimestamp === null || entry.timestamp < queryEarliestTimestamp) {
            if (!entry.isEmpty || entry.isAfterEmpty)
              queryEarliestTimestamp = entry.timestamp;
          }
        }
      }
    }

    const needsFetch = hasStatusFilter ||
      queryLatestTimestamp === 0 ||
      queryEarliestTimestamp === null ||  // 캐시 미스 케이스 추가
      requestStart < (queryEarliestTimestamp || requestStart) ||  // null 체크 추가
      (queryLatestTimestamp < requestEnd && requestEnd <= now);
    return {
      hasFullCache: coveredPaths.size > 0 && !needsFetch,
      hasPartialCache: coveredPaths.size > 0 && !hasStatusFilter,
      coveredPaths,
      queryLatestTimestamp,
      queryEarliestTimestamp: queryEarliestTimestamp || requestStart  // null인 경우 requestStart 반환
    };
  }

  /**
   * 시간 범위와 검색 조건으로 데이터 조회
   * @param {{start: string|Date, end: string|Date}} range - 시간 범위
   * @param {Object} options - 옵션 객체
   * @param {string[]} [options.deviceSrns] - 장치 일련번호 리스트
   * @param {'object'|'array'|'paths'} [options.format='object'] - 반환 형식 ('object'|'array'|'paths')
   * @param {Object} [options.query] - 알람 검색 쿼리
   * @param {string} [options.query.deviceType] - 장치 타입
   * @param {string} [options.query.alarmItem] - 경보 항목
   * @param {number} [options.query.alarmType] - 경보 종류
   * @param {number} [options.query.alarmLevel] - 경보 레벨
   * @param {0|1} [options.query.alarmStatus] - 경보 상태 (0 또는 1)
   * @param {boolean} [options.query.ignoreEvent] - 경보 타입이 Event인 경보 필터링
   * @returns {Promise<Object|Array|string[]>} 지정된 형식의 결과
   */
  async getData(range, options = {}) {
    const {
      deviceSrns = null,
      format = 'object',
      query = {}
    } = options;

    if (query.alarmType !== undefined) query.alarmType = Number(query.alarmType);
    if (query.alarmLevel !== undefined) query.alarmLevel = Number(query.alarmLevel);
    if (query.alarmStatus !== undefined) query.alarmStatus = query.alarmStatus ? 1 : 0;
    if (query.ignoreEvent !== undefined) query.ignoreEvent = Boolean(query.ignoreEvent);

    try {
      const normalizedQuery = this._normalizeQuery(query);
      if (this._hasStatusFilter(normalizedQuery)) {
        const paths = await this._fetchDataFromApiWithDeduplication(range, query);
        return this._formatResult(new Set(paths), format, deviceSrns);
      }

      let resultPaths = new Set();
      // 캐시 상태 확인 (락 필요)
      const cacheStatus = await this.lock.acquire('cache-lock', () =>
        this._analyzeQueryCacheStatus(range, normalizedQuery)
      );

      // 캐시된 데이터 수집 (락 필요)
      if (cacheStatus.hasPartialCache) {
        await this.lock.acquire('cache-lock', () => {
          cacheStatus.coveredPaths.forEach(path => resultPaths.add(path));
          this.emit('partialCacheHit', { range, query });
        });
      }

      // API 호출이 필요한 경우
      if (!cacheStatus.hasFullCache || this._hasStatusFilter(normalizedQuery)) {
        const fetchRanges = this._calculateFetchRanges(range, cacheStatus);

        // 병렬로 API 호출 수행 (락 불필요)
        const fetchPromises = fetchRanges.map(fetchRange =>
          this._fetchDataFromApiWithDeduplication(fetchRange, query)
        );

        const results = await Promise.all(fetchPromises);

        // 새로운 데이터를 캐시에 저장 (락 필요)
        for (const [index, paths] of Object.entries(results)) {
          const fetchRange = fetchRanges[index];
          for (const path of paths) {
            resultPaths.add(path);
          }

          this._createEmptyCache(fetchRange.start, normalizedQuery, false);
          await this._updateCacheWithLock(paths, normalizedQuery);
          this._createEmptyCache(fetchRange.end, normalizedQuery, true);

          this.emit('cacheUpdated', { range, query });
        }
      } else {
        this.emit('fullCacheHit', { range, query });
      }

      // 결과 포맷팅 (락 불필요)
      return this._formatResult(resultPaths, format, deviceSrns);
    } catch (error) {
      this.emit('error', error);
      throw error;
    }
  }

  /**
   * API 호출이 필요한 시간 범위 계산
   */
  _calculateFetchRanges(range, cacheStatus) {
    const fetchRanges = [];
    const requestStart = new Date(range.start).getTime();
    const requestEnd = new Date(range.end).getTime();

    // alarmStatus 필터가 있는 경우 항상 전체 범위를 조회하도록 수정
    if (cacheStatus.normalizedQuery !== null ||
      cacheStatus.queryEarliestTimestamp === null ||
      cacheStatus.queryLatestTimestamp === 0) {
      // 전체 범위 조회
      fetchRanges.push({ start: range.start, end: range.end });
    } else {
      if (requestStart < cacheStatus.queryEarliestTimestamp) {
        fetchRanges.push({
          start: range.start,
          end: new Date(cacheStatus.queryEarliestTimestamp).toISOString()
        });
      }

      if (cacheStatus.queryLatestTimestamp < requestEnd && requestEnd <= Date.now()) {
        fetchRanges.push({
          start: new Date(cacheStatus.queryLatestTimestamp).toISOString(),
          end: range.end
        });
      }
    }

    return fetchRanges;
  }

  _createEmptyCache(time, normalizedQuery, isBefore) {
    const path = `/Mobius/EMPTY/some/${time}`;
    if (!this.cache.has(path)) {
      this.cache.set(path, {
        queries: new Set([normalizedQuery]),
        lastAccessed: Date.now(),
        timestamp: new Date(time).getTime(),
        isEmpty: true,
        isBeforeEmpty: isBefore,
        isAfterEmpty: !isBefore
      });
    }
  }

  _updateCache(path, normalizedQuery, timestamp) {
    if (!this.cache.has(path)) {
      this.cache.set(path, {
        queries: new Set([normalizedQuery]),
        lastAccessed: Date.now(),
        timestamp,
        isEmpty: false,
        isBeforeEmpty: false,
        isAfterEmpty: false
      });
    } else {
      const entry = this.cache.get(path);
      entry.queries.add(normalizedQuery);
      entry.lastAccessed = Date.now();
      entry.timestamp = timestamp;
      entry.isEmpty = false;
      entry.isBeforeEmpty = false;
      entry.isAfterEmpty = false;
    }
  }

  _extractTimestamp(path) {
    const match = path.match(this.pathRegex);
    if (!match) return 0;
    return new Date(match[2]).getTime();
  }

  _formatResult(paths, format, deviceSrns) {
    const deviceSrnSet = deviceSrns ? new Set(deviceSrns) : null;
    switch (format) {
      case 'array':
        return this._formatAsArray(paths, deviceSrnSet);
      case 'paths':
        return this._formatAsPaths(paths, deviceSrnSet);
      case 'object':
      default:
        return this._formatAsObject(paths, deviceSrnSet);
    }
  }

  clear() {
    this.cache.clear();
    this.emit('cacheCleared');
  }

  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.config.maxSize,
      itemTTL: this.config.itemTTL,
      cleanupInterval: this.config.cleanupInterval
    };
  }

  destroy() {
    clearInterval(this.cleanupInterval);
    this.cache.clear();
    this.removeAllListeners();
  }
}

// TODO: config 파일에서 config 설정하기
module.exports = new TimeRangeStore();

// module.exports.on('cacheExpired', (e) => {
//   console.log('cacheExpired', e);
// });
// module.exports.on('apiFetch', (e) => {
//   console.log('apiFetch', e);
// });
// module.exports.on('partialCacheHit', (e) => {
//   console.log('partialCacheHit', e);
// });
// module.exports.on('cacheUpdated', (e) => {
//   console.log('cacheUpdated', e);
// });
// module.exports.on('fullCacheHit', (e) => {
//   console.log('fullCacheHit', e);
// });
// module.exports.on('error', (e) => {
//   console.log('error', e);
// });
// module.exports.on('cacheCleared', (e) => {
//   console.log('cacheCleared', e);
// });
