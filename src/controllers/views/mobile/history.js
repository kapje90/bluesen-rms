const config = require('../../../../config');

const { toTitleCase } = require('../../../utils/data');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../core/repository/alarmItems');
const RmsAlarmItemTypeRepository = require('../../../core/repository/alarmItemType');
const RmsAlarmTypeRepository = require('../../../core/repository/alarmType');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');

module.exports.filter = wrapAsyncDBController(async (req, res) => {
  let {
    d = config.const.DEFAULT_ALARM_HISTORY_PEROID,  // 기간(단위 일)
    m = undefined,                                  // 기간(단위 월)
    dt = undefined,                                 // 장치 타입
    al = undefined,                                 // 경보 레벨
    at = undefined,                                 // 경보 종류
    as = undefined,                                 // 경보 상태
    sm = undefined,                                 // 필터 시작 일시
    em = undefined,                                 // 필터 종료 일시
    ait = undefined,                                // 경보원
    ia = undefined,                                 // 설치 지역
    am = undefined,                                 // 경보 메시지
  } = req.query;
  d = isNaN(d) || d > 30 || d < 1 ? undefined : parseInt(d);
  m = isNaN(m) || m > 12 || m < 1 ? undefined : parseInt(m);
  if (dt) dt = dt.toUpperCase();
  if (ait) ait = toTitleCase(ait);

  dt = RmsDeviceTypeRepository.nameToIdx.hasOwnProperty(dt) ? dt : undefined;
  al = !isNaN(al) && RmsAlarmLevelRepository.levelToData.hasOwnProperty(parseInt(al)) ? parseInt(al) : undefined;
  at = !isNaN(at) && RmsAlarmTypeRepository.nameSet.has(parseInt(at)) ? parseInt(at) : undefined;
  as = Array.isArray(as) && as.length
    ? as.filter(n => n >= 0 && n <= 2).map(n => parseInt(n))
    : (as >= 0 && as <= 2 ? [parseInt(as)] : undefined);
  sm = isNaN(new Date(sm)) ? undefined : new Date(sm);
  em = isNaN(new Date(em)) ? undefined : new Date(em);
  ait = RmsAlarmItemTypeRepository.nameToIdx.hasOwnProperty(ait) ? ait : undefined;

  let mode = 'date';
  if (sm && em) mode = 'range';
  else if (m) mode = 'month';

  if (mode === 'date') {
    em = new Date();
    sm = new Date(new Date(em).setDate(em.getDate() - d));
    sm.setHours(0, 0, 0, 0);
  }
  else if (mode === 'month') {
    em = new Date();
    sm = new Date(new Date(em).setMonth(em.getMonth() - m));
    sm.setHours(0, 0, 0, 0);
  }

  res.render('pages/mobile/history/filter', {
    title: '이력',
    showTopHeaderLeft: false,
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'history',
    alarmLevels: RmsAlarmLevelRepository.list,
    alarmLevelToData: RmsAlarmLevelRepository.levelToData,
    alarmTypes: RmsAlarmTypeRepository.list,
    deviceTypes: RmsDeviceTypeRepository.list,
    alarmItemTypes: RmsAlarmItemTypeRepository.list,
    alarmItemToData: RmsAlarmItemsRepository.nameToData,
    range: {
      mode,
      date: d,
      month: m,
      start: sm,
      end: em,
    },
    selected: { dt, al, at, as, ait, ia, am },
    DEFAULT_ALARM_HISTORY_PEROID: config.const.DEFAULT_ALARM_HISTORY_PEROID,
  });
}, false);

module.exports.result = wrapAsyncDBController(async (req, res) => {
  let {
    d = config.const.DEFAULT_ALARM_HISTORY_PEROID,  // 기간(단위 일)
    m = undefined,                                  // 기간(단위 월)
    dt = undefined,                                 // 장치 타입
    al = undefined,                                 // 경보 레벨
    at = undefined,                                 // 경보 종류
    as = undefined,                                 // 경보 상태
    sm = undefined,                                 // 필터 시작 일시
    em = undefined,                                 // 필터 종료 일시
    ait = undefined,                                // 경보원
    ia = undefined,                                 // 설치 지역
    am = undefined,                                 // 경보 메시지
  } = req.query;
  d = isNaN(d) || d > 30 || d < 1 ? undefined : parseInt(d);
  m = isNaN(m) || m > 12 || m < 1 ? undefined : parseInt(m);
  if (dt) dt = dt.toUpperCase();
  if (ait) ait = toTitleCase(ait);

  dt = RmsDeviceTypeRepository.nameToIdx.hasOwnProperty(dt) ? dt : undefined;
  al = !isNaN(al) && RmsAlarmLevelRepository.levelToData.hasOwnProperty(parseInt(al)) ? parseInt(al) : undefined;
  at = !isNaN(at) && RmsAlarmTypeRepository.nameSet.has(parseInt(at)) ? parseInt(at) : undefined;
  as = Array.isArray(as) && as.length
    ? as.filter(n => n >= 0 && n <= 2).map(n => parseInt(n))
    : (as >= 0 && as <= 2 ? [parseInt(as)] : undefined);
  sm = isNaN(new Date(sm)) ? undefined : new Date(sm);
  em = isNaN(new Date(em)) ? undefined : new Date(em);
  ait = RmsAlarmItemTypeRepository.nameToIdx.hasOwnProperty(ait) ? ait : undefined;

  const deviceService = new DeviceService(req.dbConn);
  const { srnToTypeObj } = await deviceService.getDeviceListWithUtils(req.user.id);

  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);
  const srnToTypeObjKeys = Object.keys(srnToTypeObj);
  const alarmHistory = await alarmService.findMonitorsByOptions2(
    srnToTypeObjKeys.length ? srnToTypeObjKeys : [null],
    {
      date: d,
      month: m,
      deviceType: dt,
      alarmLevel: al,
      alarmType: at,
      alarmStatus: as,
      startMonth: sm,
      endMonth: em,
      installAddress: ia,
      occString: am,
    }
  );
  const alarmList = alarmHistory.data;

  res.render('pages/mobile/history/result', {
    title: '조회결과',
    showTopHeaderLeft: true,
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'history',
    alarmLevels: RmsAlarmLevelRepository.list,
    alarmLevelToData: RmsAlarmLevelRepository.levelToData,
    alarmTypes: RmsAlarmTypeRepository.list,
    deviceTypes: RmsDeviceTypeRepository.list,
    alarmItemTypes: RmsAlarmItemTypeRepository.list,
    alarmItemToData: RmsAlarmItemsRepository.ADS.nameToData,
    srnToTypeObj,
    alarmList,
    range: {
      date: alarmHistory.date,
      mode: alarmHistory.mode,
      month: alarmHistory.month,
      start: alarmHistory.start,
      end: alarmHistory.end,
      page: alarmHistory.page,
      pageSize: alarmHistory.pageSize,
      totalPages: alarmHistory.totalPages,
    },
    selected: { dt, al, at, as, ait, ia, am },
    DEFAULT_ALARM_HISTORY_PEROID: config.const.DEFAULT_ALARM_HISTORY_PEROID,
    alarmCount,
  });
}, false);