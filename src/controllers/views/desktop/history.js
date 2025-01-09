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
const FilterSettingRepository = require('../../../core/repository/filterSetting');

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
    m = config.const.DEFAULT_ALARM_HISTORY_PEROID,  // 기간(단위 월)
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
  } = req.query;
  m = isNaN(m) || m > 12 || m < 1 ? undefined : parseInt(m);
  if (dt) dt = dt.toUpperCase();
  if (ait) ait = toTitleCase(ait);

  dt = RmsDeviceTypeRepository.nameToIdx.hasOwnProperty(dt) ? dt : undefined;
  al = !isNaN(al) && RmsAlarmLevelRepository.levelToData.hasOwnProperty(parseInt(al)) ? parseInt(al) : undefined;
  at = !isNaN(at) && RmsAlarmTypeRepository.nameSet.has(parseInt(at)) ? parseInt(at) : undefined;
  as = isNaN(as) || parseInt(as) > 2 || parseInt(as) < 0 ? undefined : parseInt(as);
  sm = isNaN(new Date(sm)) ? undefined : new Date(sm);
  em = isNaN(new Date(em)) ? undefined : new Date(em);
  ait = RmsAlarmItemTypeRepository.nameToIdx.hasOwnProperty(ait) ? ait : undefined;
  page = isNaN(page) || page < 0 ? undefined : parseInt(page);
  pageSize = isNaN(pageSize) || pageSize < 0 ? undefined : parseInt(pageSize);

  const deviceService = new DeviceService(req.dbConn);
  const { srnToTypeObj } = await deviceService.getDeviceListWithUtils(req.user.id);

  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);
  const alarmHistory = await alarmService.findMonitorsByOptions2(
    Object.keys(srnToTypeObj),
    {
      month: m,
      deviceType: dt,
      alarmLevel: al,
      alarmType: at,
      alarmStatus: as,
      startMonth: sm,
      endMonth: em,
      page, pageSize
    }
  );
  const alarmList = alarmHistory.data;
  // const alarmRecogs = alarmHistory.alarmRecogs;

  const filterSettingRep = new FilterSettingRepository(req.dbConn);
  const alarmQuery = await filterSettingRep.findJsonByPrimaryKey(req.user.founder, 'mobile', '/m/alarm');
  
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
      alarmItemToData: RmsAlarmItemsRepository.nameToData,
      srnToTypeObj,
      alarmList,
      range: {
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
      alarmQuery,
    }
  );
});