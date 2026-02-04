/**
 * 장치별 마지막 데이터 수신 시각 저장 (통신 아이콘 2시간 녹색 유지용).
 * 페이지를 닫았다 다시 열어도 서버에서 복원할 수 있도록 메모리에 보관.
 */
const store = new Map();

/**
 * dt를 밀리초 타임스탬프로 변환.
 * @param {string|number|Date} dt - 15자리 문자열(YYYYMMDDHHmmss) 또는 ms 또는 Date
 * @returns {number} 밀리초, 변환 실패 시 0
 */
function dtToMs(dt) {
  if (dt == null) return 0;
  if (typeof dt === 'number') return dt;
  if (dt instanceof Date) return dt.getTime();
  if (typeof dt === 'string' && dt.length >= 15) {
    const s = dt.slice(0, 15);
    const y = Number(s.slice(0, 4));
    const m = Number(s.slice(4, 6)) - 1;
    const d = Number(s.slice(6, 8));
    const h = Number(s.slice(9, 11));
    const min = Number(s.slice(11, 13));
    const sec = Number(s.slice(13, 15));
    if (Number.isNaN(y + m + d + h + min + sec)) return 0;
    return Date.UTC(y, m, d, h, min, sec);
  }
  return 0;
}

/**
 * @param {string} srn
 * @param {string|number|Date} dt
 */
function set(srn, dt) {
  if (!srn) return;
  const ms = dtToMs(dt);
  if (ms <= 0) return;
  const prev = store.get(srn) || 0;
  if (ms > prev) store.set(srn, ms);
}

/**
 * @param {string} srn
 * @returns {number} 밀리초, 없으면 0
 */
function get(srn) {
  return store.get(srn) || 0;
}

/**
 * @returns {Object<string, number>} srn -> ms
 */
function getAll() {
  const out = {};
  for (const [srn, ms] of store) out[srn] = ms;
  return out;
}

module.exports = { set, get, getAll, dtToMs };
