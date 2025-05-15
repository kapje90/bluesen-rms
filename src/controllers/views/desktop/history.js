const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const { errors } = require('../../../utils/response');

const config = require('../../../../config');

const { toTitleCase } = require('../../../utils/data');

const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../core/repository/alarmItems');
const RmsAlarmItemTypeRepository = require('../../../core/repository/alarmItemType');
const RmsAlarmTypeRepository = require('../../../core/repository/alarmType');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');

const RmsUserRepository = require('../../../core/repository/user');
const RmsPermissionsRepository = require('../../../core/repository/permissions');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');

module.exports = wrapAsyncDBController(async (req, res) => {
  const user = await req.user.data;

  if (!user)
    throw new errors.UnauthorizedError();

  let {
    d = config.const.DEFAULT_ALARM_HISTORY_PEROID,  // 기간(단위 일)
    m = undefined,                                  // 기간(단위 월)
    srn = undefined,                                // 장치 일련번호
    dt = undefined,                                 // 장치 타입
    al = undefined,                                 // 경보 레벨
    at = undefined,                                 // 경보 종류
    as = undefined,                                 // 경보 상태
    sm = undefined,                                 // 필터 시작 일시
    em = undefined,                                 // 필터 종료 일시
    ait = undefined,                                // 경보원
    ia = undefined,                                 // 설치 지역
    am = undefined,                                 // 경보 메시지
    page = 1,                                       // 페이지 번호
    pageSize = 10,                                  // 페이지 크기
    dtSort, ilSort, otSort, duSort, lvSort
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
    : (as >= 0 && as <= 2 ? [parseInt(as)] : [0, 1, 2]);
  sm = isNaN(new Date(sm)) ? undefined : new Date(sm);
  em = isNaN(new Date(em)) ? undefined : new Date(em);
  ait = RmsAlarmItemTypeRepository.nameToIdx.hasOwnProperty(ait) ? ait : undefined;
  page = isNaN(page) || page < 0 ? undefined : parseInt(page);
  pageSize = isNaN(pageSize) || pageSize < 0 ? undefined : parseInt(pageSize);

  const deviceService = new DeviceService(req.dbConn);
  const { srnToTypeObj } = await deviceService.getDeviceListWithUtils(req.user.id);

  const sort = [];
  if (dtSort === 'asc' || dtSort === 'desc') sort.push({ column: 'device_type', direction: dtSort });
  if (ilSort === 'asc' || ilSort === 'desc') sort.push({ column: 'd.address', direction: ilSort });
  if (otSort === 'asc' || otSort === 'desc') sort.push({ column: 'occ_time', direction: otSort });
  if (duSort === 'asc' || duSort === 'desc') sort.push({ column: 'duration_time', direction: duSort });
  if (lvSort === 'asc' || lvSort === 'desc') sort.push({ column: 'alarm_level', direction: lvSort });

  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);
  const srnToTypeObjKeys = Object.keys(srnToTypeObj);
  const alarmHistory = await alarmService.findMonitorsByOptions2(
    srn ? (srnToTypeObj[srn] ? [srn] : [null]) : (srnToTypeObjKeys.length ? srnToTypeObjKeys : [null]),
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
      page, pageSize, sort
    }
  );
  const alarmList = alarmHistory.data;
  // const alarmRecogs = alarmHistory.alarmRecogs;

  res.render(
    'pages/desktop/history',
    {
      menuActive: 'history',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
      alarmLevels: RmsAlarmLevelRepository.list,
      alarmLevelToData: RmsAlarmLevelRepository.levelToData,
      alarmTypes: RmsAlarmTypeRepository.list,
      alarmTypeNameToData: RmsAlarmTypeRepository.nameToData,
      deviceTypes: RmsDeviceTypeRepository.list,
      alarmItemTypes: RmsAlarmItemTypeRepository.list,
      alarmItemToData: RmsAlarmItemsRepository.ADS.nameToData,
      srnToTypeObj,
      alarmList,
      range: {
        mode: alarmHistory.mode,
        date: alarmHistory.date,
        month: alarmHistory.month,
        start: alarmHistory.start,
        end: alarmHistory.end,
        page: alarmHistory.page,
        pageSize: alarmHistory.pageSize,
        total: alarmHistory.total,
        totalPages: alarmHistory.totalPages,
      },
      sort: { dtSort, ilSort, otSort, duSort, lvSort },
      selected: { srn, dt, al, at, as, ait, ia, am },
      DEFAULT_ALARM_HISTORY_PEROID: config.const.DEFAULT_ALARM_HISTORY_PEROID,
      alarmCount,
    }
  );
}, false);