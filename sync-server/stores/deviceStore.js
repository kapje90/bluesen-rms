const { EventEmitter } = require('events');

class DeviceStore extends EventEmitter {
  constructor(config = {}) {
    super();
    this.cache = new Map();
    this.config = {
      maxSize: 2000,
      cleanupInterval: 900000,
      itemTTL: 3600000,
      ...config
    };
    this._setupCleanupInterval();
  }

  /**
   * 주기적인 캐시 정리 작업을 설정합니다.
   * @private
   */
  _setupCleanupInterval() {
    this.cleanupInterval = setInterval(() => {
      this._cleanup();
    }, this.config.cleanupInterval);
  }

  /**
   * 캐시 키를 생성합니다.
   * @private
   * @param {string} deviceSrn - 장치 일련번호
   * @param {string} tdType - 데이터 타입
   * @returns {string} 캐시 키
   */
  _generateKey(deviceSrn, tdType) {
    return `${deviceSrn}:${tdType}`;
  }

  /**
   * 만료된 캐시 항목을 정리합니다.
   * @private
   */
  _cleanup() {
    const now = Date.now();
    const entries = Array.from(this.cache.entries());

    for (const [key, entry] of entries) {
      if (now - entry.lastAccessed > this.config.itemTTL) {
        this.cache.delete(key);
        this.emit('cacheItemExpired', { key, data: entry.data });
      }
    }

    if (this.cache.size > this.config.maxSize) {
      const sortedEntries = entries
        .sort((a, b) => a[1].lastAccessed - b[1].lastAccessed)
        .slice(0, this.cache.size - this.config.maxSize);

      for (const [key] of sortedEntries) {
        this.cache.delete(key);
      }
    }
  }

  /**
   * 캐시된 디바이스 데이터를 조회합니다.
   * @param {string} deviceSrn - 장치 일련번호
   * @param {string} tdType - 데이터 타입
   * @returns {Promise<Object|null>} 캐시된 데이터 또는 null
   */
  async get(deviceSrn, tdType) {
    const key = this._generateKey(deviceSrn, tdType);
    const entry = this.cache.get(key);
    const now = Date.now();

    if (entry && (now - entry.lastAccessed < this.config.itemTTL)) {
      entry.lastAccessed = now;
      this.emit('cacheHit', { key, data: entry.data });
      return entry.data;
    }

    this.emit('cacheMiss', { deviceSrn, tdType });
    return null;
  }

  /**
   * 디바이스 데이터를 캐시에 저장합니다.
   * @param {string} deviceSrn - 장치 일련번호
   * @param {string} tdType - 데이터 타입
   * @param {Object} data - 저장할 데이터
   */
  set(deviceSrn, tdType, data) {
    const key = this._generateKey(deviceSrn, tdType);
    const entry = {
      key,
      data,
      lastAccessed: Date.now()
    };

    this.cache.set(key, entry);
    this.emit('cacheUpdated', { key, data });
  }

  /**
   * 최근에 사용된 키가 존재할 경우에만 캐시에 업데이트 합니다.
   * @param {string} deviceSrn - 장치 일련번호
   * @param {string} tdType - 데이터 타입
   * @param {Object} data - 저장할 데이터
   */
  update(deviceSrn, tdType, data) {
    const key = this._generateKey(deviceSrn, tdType);
    const isCacheHit = this.cache.get(key);
    const now = Date.now();

    if (isCacheHit && (now - isCacheHit.lastAccessed < this.config.itemTTL)) {
      const entry = {
        key,
        data,
        lastAccessed: now
      };

      this.cache.set(key, entry);
      this.emit('cacheUpdated', { key, data });
    }
  }

  /**
   * 특정 디바이스 데이터를 캐시에서 제거합니다.
   * @param {string} deviceSrn - 장치 일련번호
   * @param {string} tdType - 데이터 타입
   * @returns {boolean} 제거 성공 여부
   */
  remove(deviceSrn, tdType) {
    const key = this._generateKey(deviceSrn, tdType);
    return this.cache.delete(key);
  }

  /**
   * 캐시를 초기화합니다.
   */
  clear() {
    this.cache.clear();
    this.emit('cacheCleared');
  }

  /**
   * 현재 캐시 크기를 반환합니다.
   * @returns {number} 캐시 크기
   */
  getCacheSize() {
    return this.cache.size;
  }

  /**
   * 캐시 통계 정보를 반환합니다.
   * @returns {Object} 캐시 통계
   */
  getStats() {
    return {
      size: this.cache.size,
      maxSize: this.config.maxSize,
      itemTTL: this.config.itemTTL,
      cleanupInterval: this.config.cleanupInterval
    };
  }

  /**
   * 캐시 매니저를 정리합니다.
   */
  destroy() {
    clearInterval(this.cleanupInterval);
    this.cache.clear();
    this.removeAllListeners();
  }
}

// TODO: config 파일에서 config 설정하기
module.exports = new DeviceStore();

// module.exports.on('cacheItemExpired', (e) => {
//   console.log('cacheItemExpired', e);
// });
// module.exports.on('cacheHit', (e) => {
//   console.log('cacheHit', e);
// });
// module.exports.on('cacheMiss', (e) => {
//   console.log('cacheMiss', e);
// });
// module.exports.on('cacheUpdated', (e) => {
//   console.log('cacheUpdated', e);
// });
// module.exports.on('cacheUpdated', (e) => {
//   console.log('cacheUpdated', e);
// });
// module.exports.on('cacheCleared', (e) => {
//   console.log('cacheCleared', e);
// });